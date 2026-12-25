"""Regression tests using isolated on-disk databases and real cookie sessions.

Replaces the original gateway test's static ONLINE, seeded data, fake mAP and
solver/mesh success assertions. Provider-specific tests are in test_intelligence.
"""

import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Config
from backend.app.db import migrate
from backend.app.security import token_hash
from backend.main import create_app
from backend.testing import (
    HEADERS,
    HOSPITAL,
    PASSWORD,
    POSITION,
    VEHICLE,
    credentials,
    expect,
    image_bytes,
    png_chunk,
    report,
)


def test_health_openapi_and_no_seed_data(server, conn, actor):
    assert expect(server.get("/api/health")) == {"status": "ok", "schema": 4, "database": "ok"}
    assert "/api/incidents" in expect(server.get("/openapi.json"))["paths"]
    assert "/api/incidents" in server.get("/docs").text
    client = actor("new")
    for path in ("incidents", "hospitals"):
        assert expect(client.get("/api/" + path)) == []
    for path in ("v1/mesh/topology", "v1/system/health", "v1/vision/analyze", "v1/routing/solver"):
        assert server.get("/api/" + path).status_code == 404
    conn.execute("ALTER TABLE users RENAME TO missing_users")
    expect(server.get("/api/health"), 503)


def test_migrations_restart_and_forward_version_guard(server, conn):
    expect(server.post("/api/register", json=credentials("owner")), 201)
    original = expect(server.post("/api/incidents", json=report(sos=True)))
    with TestClient(create_app(), headers=HEADERS) as restarted:
        expect(restarted.post("/api/login", json=credentials("owner")))
        assert expect(restarted.get("/api/incidents")) == [original]
    conn.execute("PRAGMA user_version=9999")
    with pytest.raises(RuntimeError):
        migrate(server.app.state.settings.db)


def test_opaque_session_login_logout_expiry(server, conn):
    body = credentials("test")
    expect(server.post("/api/login", json=body), 401)
    registration = server.post("/api/register", json=body)
    assert expect(registration, 201)["role"] == "citizen"
    assert "HttpOnly" in registration.headers["set-cookie"]
    assert "SameSite=strict" in registration.headers["set-cookie"]
    assert registration.headers["cache-control"] == "no-store"
    assert "frame-ancestors 'none'" in registration.headers["content-security-policy"]
    first = server.cookies["aapda"]
    assert conn.execute("SELECT digest FROM sessions").fetchone()[0] == token_hash(first)
    assert conn.execute("SELECT password_hash FROM users").fetchone()[0].startswith("$argon2id$")
    expect(server.post("/api/register", json=body), 409)
    expect(server.post("/api/login", json={**body, "password": PASSWORD + "wrong"}), 401)
    expect(server.post("/api/login", json=body))
    second = server.cookies["aapda"]
    assert first != second
    assert conn.execute("SELECT count(*) FROM sessions").fetchone()[0] == 1
    expect(server.post("/api/logout"))
    assert not server.cookies
    server.cookies.set("aapda", second)
    expect(server.get("/api/me"), 401)
    server.cookies.clear()
    expect(server.post("/api/login", json=body))
    conn.execute("UPDATE sessions SET expires_at=0")
    expect(server.get("/api/me"), 401)


def test_origin_host_and_header_protection(server):
    client = TestClient(server.app)
    for headers in (
        {},
        {**HEADERS, "origin": "https://untrusted.example"},
        {**HEADERS, "sec-fetch-site": "cross-site"},
    ):
        expect(client.post("/api/register", json=credentials("x"), headers=headers), 403)
    assert client.get("/api/health", headers={"host": "evil.example"}).status_code == 400
    options = server.options("/api/register", headers={"origin": "https://untrusted.example"})
    assert "access-control-allow-origin" not in options.headers
    expect(
        server.post(
            "/api/register", json=credentials("x"), headers={"origin": "http://testserver"}
        ),
        201,
    )
    expect(server.post("/api/incidents", json=report(), headers={"X-Account-Id": "2"}), 403)
    expect(server.get("/api/me", headers={"X-Account-Id": "2"}), 403)


def test_production_config(monkeypatch, server, tmp_path):
    monkeypatch.setenv("AAPDA_ENV", "production")
    for invalid in (
        "",
        "http://ops.example.org",
        "https://user@host",
        "https://ops.example.org/path",
    ):
        monkeypatch.setenv("AAPDA_ORIGIN", invalid)
        with pytest.raises(ValueError):
            Config.read()
    monkeypatch.setenv("AAPDA_ORIGIN", "https://ops.example.org")
    monkeypatch.setattr("backend.main.ROOT", tmp_path)
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("Application")
    (dist / "sw.js").write_text("// service worker")
    (dist / "manifest.webmanifest").write_text("{}")
    with TestClient(create_app(), base_url="https://ops.example.org", headers=HEADERS) as client:
        r = client.post("/api/register", json=credentials("staff"))
        assert r.status_code == 201
        assert "__Host-aapda=" in r.headers["set-cookie"] and "Secure" in r.headers["set-cookie"]
        assert "strict-transport-security" in r.headers
        assert client.get("/").text == "Application"
        assert "javascript" in client.get("/sw.js").headers["content-type"]
        assert "manifest+json" in client.get("/manifest.webmanifest").headers["content-type"]
        expect(client.get("/api/me"))


def test_rate_limiting(server):
    for _ in range(20):
        expect(server.post("/api/register", json={}), 422)
    result = server.post("/api/login", json={})
    assert result.status_code == 429 and result.headers["retry-after"] == "60"
    expect(server.get("/api/health"))


def test_privilege_boundaries(actor, server):
    for path in ("me", "incidents", "hospitals", "vehicles", "allocations", "users", "audit"):
        expect(server.get("/api/" + path), 401)
    for invalid in ({"role": "admin"}, {"password": "short"}, {"email": "bad"}):
        result = server.post("/api/register", json={**credentials("invalid"), **invalid})
        expect(result, 422)
        assert PASSWORD not in result.text
    user = actor("user")
    for path in ("vehicles", "allocations", "users", "audit"):
        expect(user.get("/api/" + path), 403)
    expect(user.post("/api/vehicles", json=VEHICLE), 403)
    expect(user.post("/api/hospitals", json=HOSPITAL), 403)
    expect(user.patch("/api/users/1", json={"role": "admin"}), 403)
    admin = actor("admin", "admin")
    expect(admin.patch("/api/users/2", json={"role": "citizen"}), 403)
    assert expect(admin.patch("/api/users/1", json={"role": "hospital"}))["role"] == "hospital"
    expect(user.get("/api/me"), 401)
    assert expect(user.post("/api/login", json=credentials("user")))["role"] == "hospital"
    expect(user.post("/api/hospitals", json=HOSPITAL), 201)
    expect(admin.patch("/api/users/1", json={"role": "citizen"}), 409)


def test_incident_crud_access_and_validation(actor):
    one, two = actor("one"), actor("two")
    for invalid in (
        {"lat": 91},
        {"lng": 181},
        {"lat": True},
        {"severity": "red"},
        {"people": "1"},
        {"people": 0},
        {"sos": 1},
        {"title": "   "},
        {"status": "resolved"},
        {"client_id": "invalid"},
    ):
        expect(one.post("/api/incidents", json=report(**invalid)), 422)
    title = "<script>' ); DROP TABLE incidents; --"
    item = expect(one.post("/api/incidents", json=report(title=title)))
    assert item["title"] == title
    assert expect(two.get("/api/incidents")) == []
    for suffix in ("", "/history", "/image"):
        expect(two.get("/api/incidents/1" + suffix), 404)
    expect(two.patch("/api/incidents/1", json={"title": "other"}), 404)
    expect(two.delete("/api/incidents/1"), 404)
    expect(one.patch("/api/incidents/1", json={"status": "acknowledged"}), 403)
    expect(one.patch("/api/incidents/1", json={"title": None}), 422)
    assert expect(one.patch("/api/incidents/1", json={"title": "Edited"}))["title"] == "Edited"
    expect(one.delete("/api/incidents/1"))
    assert expect(one.get("/api/incidents/1"))["status"] == "withdrawn"
    expect(one.delete("/api/incidents/1"), 409)
    assert [e["action"] for e in expect(one.get("/api/incidents/1/history"))] == [
        "withdrawn",
        "edited",
        "reported",
    ]


def test_sos_idempotency_and_audit(actor, conn):
    user = actor("owner")
    other = actor("other")
    operator = actor("operator", "rescue")
    payload = report(sos=True, severity="low")
    with ThreadPoolExecutor(max_workers=4) as pool:
        replies = list(
            pool.map(lambda _: expect(user.post("/api/incidents", json=payload)), range(4))
        )
    assert all(item["severity"] == "critical" and item["id"] == 1 for item in replies)
    assert len(expect(operator.get("/api/incidents"))) == 1
    expect(user.post("/api/incidents", json={**payload, "people": 3}), 409)
    assert expect(other.post("/api/incidents", json=payload))["id"] == 2
    expect(user.patch("/api/incidents/1", json={"severity": "low"}), 422)
    expect(operator.patch("/api/incidents/1", json={"status": "resolved"}), 409)
    expect(operator.patch("/api/incidents/1", json={"status": "acknowledged", "note": "Seen"}))
    assert expect(user.post("/api/incidents", json=payload))["status"] == "acknowledged"
    expect(user.delete("/api/incidents/1"), 409)
    expect(operator.patch("/api/incidents/1", json={"status": "resolved"}))
    events = expect(user.get("/api/incidents/1/history"))
    assert [e["action"] for e in events] == ["resolved", "acknowledged", "reported"]
    assert events[1]["changes"]["note"] == "Seen"
    assert str(POSITION["lat"]) not in json.dumps(events)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("DELETE FROM audit_log")
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE audit_log SET action='edited'")


def test_image_privacy_validation_and_retry(actor):
    owner = actor("owner")
    other = actor("other")
    expect(owner.post("/api/incidents", json=report()))
    path = "/api/incidents/1/image"
    expect(owner.get(path), 404)
    raw = image_bytes(size=(20, 20))
    assert b"private" in raw
    file = {"file": ("image.png", raw, "image/png")}
    expect(other.post(path, files=file), 404)
    animated = raw[:33] + png_chunk(b"acTL", bytes(8)) + raw[33:]
    for data, mime in (
        (b"<html>", "image/png"),
        (raw, "image/jpeg"),
        (animated, "image/png"),
        (raw[:-1], "image/png"),
    ):
        expect(owner.post(path, files={"file": ("invalid", data, mime)}), 415)
    wide = image_bytes(size=(16385, 1))
    expect(owner.post(path, files={"file": ("wide.png", wide, "image/png")}), 413)
    expect(owner.post(path, files={"file": ("huge", b"x" * (5 * 1024**2 + 1), "image/png")}), 413)
    expect(owner.post(path, content=b"x" * (6 * 1024**2 + 1)), 413)
    for _ in range(2):
        assert expect(owner.post(path, files=file))["has_image"]
    r = owner.get(path)
    assert r.headers["content-type"] == "image/jpeg" and b"private" not in r.content
    expect(other.get(path), 404)
    assert len(expect(owner.get("/api/incidents/1/history"))) == 2


def test_proxy_budget_only_for_configured_peer(monkeypatch, server):
    for bad in ("*", "0.0.0.0", "127.0.0.1/8", "8.8.8.8"):
        monkeypatch.setenv("AAPDA_TRUSTED_PROXY", bad)
        with pytest.raises(ValueError, match="TRUSTED_PROXY"):
            Config.read()
    monkeypatch.setenv("AAPDA_TRUSTED_PROXY", "127.0.0.1")

    def check(peer, expected):
        with TestClient(create_app(), headers=HEADERS, client=(peer, 3333)) as edge:
            for i in range(21):
                headers = {"X-Aapda-Client-IP": "192.0.2.1" if i < 20 else "192.0.2.2"}
                expect(
                    edge.post("/api/login", json={}, headers=headers), 422 if i < 20 else expected
                )
            expect(
                edge.post("/api/login", json={}, headers={"X-Aapda-Client-IP": "192.0.2.1"}), 429
            )

    check("127.0.0.1", 422)
    check("127.0.0.2", 429)


def test_category_round_trip_and_retries(actor, conn):
    owner = actor("category")
    original = report()
    row = expect(owner.post("/api/incidents", json=original))
    assert row["category"] == "other"
    assert expect(owner.post("/api/incidents", json=dict(original, category="other"))) == row
    expect(owner.post("/api/incidents", json=dict(original, category="fire")), 409)
    expect(owner.post("/api/incidents", json=report(category="unsupported")), 422)
    new = expect(
        owner.patch(
            "/api/incidents/1", json={"category": "flood", "expected_updated_at": row["updated_at"]}
        )
    )
    assert (
        new["category"] == conn.execute("SELECT category FROM incidents").fetchone()[0] == "flood"
    )


def test_unavailable_database_and_sanitized_log(server, monkeypatch):
    from backend.app import db

    def offline(*args):
        raise sqlite3.OperationalError("private filesystem path")

    monkeypatch.setattr(db, "connect", offline)
    response = server.get("/api/health")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable. Retry shortly."}


def test_upgrade_existing_v2_outbox(tmp_path, monkeypatch):
    from hashlib import sha256

    from backend.app.db import MIGRATIONS

    path = tmp_path / "legacy.db"
    monkeypatch.setenv("AAPDA_DB", str(path))
    monkeypatch.setenv("AAPDA_ENV", "development")
    monkeypatch.delenv("AAPDA_ORIGIN", raising=False)
    # Apply the first two real migrations and create a session on that database.
    con = sqlite3.connect(path)
    for script in MIGRATIONS[:2]:
        con.executescript(script.read_text(encoding="utf-8"))
    con.execute("PRAGMA user_version=2")
    client = TestClient(create_app(), headers=HEADERS)
    expect(client.post("/api/register", json=credentials("legacy")), 201)
    payload = report()
    old = dict(
        **POSITION,
        client_id=payload["client_id"],
        title=payload["title"],
        description="",
        severity="high",
        sos=False,
        people=1,
        needs_beds=False,
    )
    digest = sha256(json.dumps(old, separators=(",", ":")).encode()).hexdigest()
    con.execute(
        """INSERT INTO incidents(client_id,reporter_id,request_digest,title,description,severity,lat,lng,sos,people,needs_beds,created_at,updated_at)
         VALUES (?,1,?,?,'','high',20.2961,85.8245,0,1,0,'2026-01-01','2026-01-01')""",
        (payload["client_id"], digest, payload["title"]),
    )
    con.commit()
    migrate(path)
    upgraded = expect(client.post("/api/incidents", json=payload))
    assert upgraded["category"] == "other" and upgraded["id"] == 1
    assert con.execute("SELECT count(*) FROM incidents").fetchone()[0] == 1
    assert con.execute("PRAGMA foreign_key_check").fetchall() == []
    con.close()
    client.close()


def test_community_feed(server, actor):
    expect(server.get("/api/community"), 401)
    owner, reader = actor("source"), actor("viewer")
    first = expect(owner.post("/api/incidents", json=report(sos=True)))
    second = expect(reader.post("/api/incidents", json=report()))
    fields = {"id", "category", "severity", "sos", "status", "created_at", "updated_at"}
    summaries = [{key: item[key] for key in fields} for item in (second, first)]
    for client in (owner, reader):
        rows = expect(client.get("/api/community"))
        assert [{key: r[key] for key in fields} for r in rows] == summaries
        assert set(rows[0]) == fields | {
            "area",
            "mine",
            "verdict",
            "revision",
            "need",
            "offers",
            "offered",
            "flagged",
            "concerns",
        }
        assert rows[0]["mine"] != rows[1]["mine"]
        assert expect(client.get("/api/community?view=sos")) == rows[1:]
        assert expect(client.get("/api/community?view=resolved")) == []
        assert expect(client.get(f"/api/community?before={second['id']}")) == rows[1:]
    path = f"/api/incidents/{first['id']}"
    expect(reader.get(path), 404)
    expect(reader.delete(path), 404)
    expect(owner.delete(path))
    assert expect(reader.get("/api/community")) == rows[:1]


def test_community_actions(actor):
    a, b, c = actor("person"), actor("helper"), actor("moderator", "rescue")
    i = expect(a.post("/api/incidents", json=report(lat=20.2961, lng=85.8245, sos=True)))
    root = "/api/community"

    def get(who):
        return expect(who.get(root))[0]

    def act(who, action, status=200, **extra):
        return expect(
            who.post(
                root + "/" + str(i["id"]),
                json={
                    "action": action,
                    "revision": get(who)["revision"],
                    "updated_at": i["updated_at"],
                    **extra,
                },
            ),
            status,
        )

    near = {"y": 405, "x": 1716, "radius": 10}
    assert expect(b.post(root + "/nearby", json=near))[0]["area"] == {"lat": 20.275, "lng": 85.825}
    assert expect(a.post(root + "/nearby", json=near)) == []
    assert expect(b.post(root + "/nearby", json={**near, "y": 0})) == []
    expect(b.get(root + "?view=review"), 403)
    act(b, "request", 403, need="supplies")
    act(b, "offer", 409, contact_consent=True)
    act(a, "request", need="supplies")
    act(b, "offer", 422)
    contacts = root + "/" + str(i["id"]) + "/contacts"
    expect(a.post(contacts), 403)
    expect(b.post(contacts), 403)
    act(c, "review", verdict="verified", note="Checked independently")
    act(a, "offer", 403, contact_consent=True)
    act(b, "offer", contact_consent=True)
    act(b, "offer", contact_consent=True)
    assert get(a)["offers"] == 1 and get(b)["offered"]
    assert expect(c.post(contacts)) == [expect(b.get("/api/me"))["email"]]
    act(b, "retract")
    assert expect(c.post(contacts)) == []
    assert get(a)["offers"] == 0
    act(b, "offer", contact_consent=True)
    act(a, "cancel")
    assert get(a)["offers"] == 0
    act(b, "flag", reason="duplicate")
    assert get(c)["concerns"] == {"duplicate": 1} and get(a)["concerns"] is None
    review = {"verdict": "rejected", "note": "Duplicate of previous report"}
    act(b, "review", 403, **review)
    act(c, "review", **review)
    assert expect(b.get(root)) == []
    assert expect(b.post(root + "/nearby", json=near)) == []
    assert expect(c.get(root + "?view=review"))[0]["verdict"] == "rejected"
    assert expect(a.get("/api/incidents")) == [i]
    expect(
        c.post(
            root + "/" + str(i["id"]),
            json={
                "action": "review",
                "revision": expect(c.get(root + "?view=review"))[0]["revision"],
                "updated_at": i["updated_at"],
                "verdict": "verified",
                "note": "Checked with reporter",
            },
        )
    )
    assert get(b)["verdict"] == "verified"
    expect(a.patch("/api/incidents/" + str(i["id"]), json={"title": "Updated report"}))
    assert get(b)["verdict"] == "unverified"
    act(b, "flag", 409, reason="spam")


def test_upgrade_existing_incident_to_community(tmp_path, monkeypatch):
    from backend.app import db

    path = tmp_path / "schema-three.db"
    monkeypatch.setenv("AAPDA_DB", str(path))
    monkeypatch.setenv("AAPDA_ENV", "development")
    monkeypatch.delenv("AAPDA_ORIGIN", raising=False)
    with monkeypatch.context() as legacy:
        legacy.setattr(db, "MIGRATIONS", db.MIGRATIONS[:3])
        db.migrate(path)
        with TestClient(create_app(), headers=HEADERS) as client:
            expect(client.post("/api/register", json=credentials("original")), 201)
            incident = expect(client.post("/api/incidents", json=report(sos=True)))
    with sqlite3.connect(path) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 3
    db.migrate(path)
    db.migrate(path)
    with TestClient(create_app(), headers=HEADERS) as client:
        expect(client.post("/api/login", json=credentials("original")))
        assert expect(client.get("/api/incidents")) == [incident]
        assert expect(client.get("/api/community"))[0]["verdict"] == "unverified"
        assert expect(client.get("/api/health"))["schema"] == 4
