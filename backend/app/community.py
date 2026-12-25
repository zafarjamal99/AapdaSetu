"""Authenticated summaries, assistance and operator review. No private report data on the wire."""

from math import floor
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field, StrictBool

from .db import audit, record, transaction
from .planning import distance
from .resources import Id
from .security import DB, Payload, User, require

router = APIRouter(prefix="/community")
Need = Literal["supplies", "translation", "remote_support"]
Reason = Literal["duplicate", "inaccurate", "spam"]
Verdict = Literal["verified", "rejected"]
View = Literal["all", "active", "sos", "resolved", "help", "review"]
Cursor = Annotated[int | None, Query(gt=0, le=2**53 - 1)]


class Area(Payload):
    lat: float
    lng: float


class Summary(Payload):
    id: Id
    category: str
    severity: str
    sos: bool
    status: str
    created_at: str
    updated_at: str
    area: Area
    mine: bool
    verdict: Literal["verified", "unverified", "rejected"]
    revision: int
    need: Need | None
    offers: int
    offered: bool
    flagged: bool
    concerns: dict[Reason, int] | None


def center(value, bound):
    # Stable 0.05 degree cells, including the positive boundary.
    return (min(floor(value * 20), bound * 20 - 1) + 0.5) / 20


def summaries(con, user, view, before, near=None):
    operator = user["role"] in {"admin", "rescue"}
    uid = user["id"]
    sql = """SELECT i.id,i.category,i.severity,i.sos,i.status,i.created_at,i.updated_at,
        i.lat,i.lng,i.reporter_id = ? AS mine,coalesce(s.verdict,'unverified') AS verdict,
        coalesce(s.revision,0) AS revision, s.need,
        (SELECT count(*) FROM community_offers WHERE incident_id=i.id) AS offers,
        EXISTS(SELECT 1 FROM community_offers WHERE incident_id=i.id AND user_id=?) AS offered,
        EXISTS(SELECT 1 FROM community_flags WHERE incident_id=i.id AND user_id=?) AS flagged
        FROM incidents i LEFT JOIN community_state s ON s.incident_id=i.id
        WHERE i.status != 'withdrawn'"""
    args = [uid, uid, uid]
    if view == "review":
        require(user, "admin", "rescue")
        sql += """ AND (s.verdict='rejected' OR EXISTS(
            SELECT 1 FROM community_flags WHERE incident_id=i.id AND pending=1))"""
    else:
        sql += " AND coalesce(s.verdict,'unverified') != 'rejected'"
    if view in ("active", "help"):
        sql += " AND i.status != 'resolved'"
    if view == "help":
        sql += " AND s.need IS NOT NULL"
    if view == "resolved":
        sql += " AND i.status='resolved'"
    if view == "sos":
        sql += " AND i.sos=1"
    if before is not None:
        sql += " AND i.id < ?"
        args.append(before)
    if near:
        sql += """ AND i.reporter_id != ? AND i.status NOT IN ('resolved','withdrawn')
        AND i.severity IN ('critical','high') AND i.lat BETWEEN ? AND ?"""
        args.extend([uid, near.y / 20 - 1, near.y / 20 + 1])
    result = []
    for row in con.execute(sql + " ORDER BY i.id DESC", args):
        item = dict(row)
        area = {"lat": center(item.pop("lat"), 90), "lng": center(item.pop("lng"), 180)}
        if near and distance(area, near.origin()) > near.radius:
            continue
        item["area"] = area
        if item["status"] == "resolved":
            item.update(need=None, offers=0, offered=False)
        item["concerns"] = None
        result.append(item)
        if len(result) == 51:
            break
    if operator:
        by_id = {item["id"]: item for item in result}
        if by_id:
            placeholders = ",".join("?" for _ in by_id)
            for key, reason, count in con.execute(
                "SELECT incident_id,reason,count(*) FROM community_flags WHERE pending=1 "
                f"AND incident_id IN ({placeholders}) GROUP BY incident_id,reason",
                tuple(by_id),
            ):
                by_id[key].setdefault("counts", {})[reason] = count
            for item in result:
                item["concerns"] = item.pop("counts", {})
    return result


@router.get("", response_model=list[Summary])
def community(con: DB, user: User, view: View = "all", before: Cursor = None):
    return summaries(con, user, view, before)


class Nearby(Payload):
    y: Annotated[int, Field(strict=True, ge=-1800, lt=1800)]
    x: Annotated[int, Field(strict=True, ge=-3600, lt=3600)]
    radius: Literal[10, 25, 50]

    def origin(self):
        return {"lat": (self.y + 0.5) / 20, "lng": (self.x + 0.5) / 20}


@router.post("/nearby", response_model=list[Summary])
def nearby(body: Nearby, con: DB, user: User, before: Cursor = None):
    return summaries(con, user, "active", before, body)


def invalidate_review(con, key, reset_help=False):
    con.execute(
        """UPDATE community_state SET revision=revision+1,
      verdict=CASE WHEN verdict='verified' THEN 'unverified' ELSE verdict END WHERE incident_id=?""",
        (key,),
    )
    if reset_help:
        clear_help(con, key)


def clear_help(con, key):
    con.execute("DELETE FROM community_offers WHERE incident_id=?", (key,))
    con.execute("UPDATE community_state SET need=NULL WHERE incident_id=?", (key,))


@router.post("/{key}/contacts", response_model=list[str])
def contacts(key: int, con: DB, user: User):
    require(user, "rescue", "admin")
    with transaction(con):
        item = record(con, "incidents", key)
        if item["reporter_id"] == user["id"] or item["status"] in ("withdrawn", "resolved"):
            raise HTTPException(403, "Contacts unavailable.")
        emails = [
            r[0]
            for r in con.execute(
                """SELECT u.email FROM community_offers o
            JOIN users u ON u.id=o.user_id JOIN community_state s ON s.incident_id=o.incident_id
            WHERE o.incident_id=? AND s.need IS NOT NULL AND s.verdict='verified'""",
                (key,),
            )
        ]
        audit(con, user["id"], "community", key, "contacts_accessed", {"count": len(emails)})
        return emails


class Action(Payload):
    contact_consent: StrictBool | None = None
    action: Literal["request", "cancel", "offer", "retract", "flag", "review"]
    need: Need | None = None
    reason: Reason | None = None
    verdict: Verdict | None = None
    note: Annotated[str, Field(min_length=8, max_length=300)] | None = None
    revision: Annotated[int, Field(strict=True, ge=0)]
    updated_at: str


@router.post("/{key}", response_model=dict[str, bool])
def act(key: int, body: Action, con: DB, user: User):
    uid = user["id"]
    action = body.action
    fields = body.model_dump(exclude_none=True, exclude={"action", "revision", "updated_at"})
    if action == "offer" and body.contact_consent is not True:
        raise HTTPException(422, "Consent is required for operator follow-up.")
    if set(fields) != {
        "offer": {"contact_consent"},
        "request": {"need"},
        "flag": {"reason"},
        "review": {"verdict", "note"},
    }.get(action, set()):
        raise HTTPException(422, "Invalid fields for this community action.")
    with transaction(con):
        item = record(con, "incidents", key)
        mine = item["reporter_id"] == uid
        con.execute("INSERT OR IGNORE INTO community_state(incident_id) VALUES (?)", (key,))
        state = con.execute("SELECT * FROM community_state WHERE incident_id=?", (key,)).fetchone()
        if item["status"] == "withdrawn" or (state["verdict"] == "rejected" and action != "review"):
            raise HTTPException(404, "Report unavailable.")
        if action == "review":
            require(user, "admin", "rescue")
        if mine != (action in ("request", "cancel")):
            raise HTTPException(403, "You cannot take this action on this report.")
        if state["revision"] != body.revision or item["updated_at"] != body.updated_at:
            raise HTTPException(409, "Report changed. Refresh and check the latest details.")
        if action not in ("review", "flag") and item["status"] == "resolved":
            raise HTTPException(409, "Report closed.")
        if action == "review":
            con.execute(
                "UPDATE community_state SET verdict=? WHERE incident_id=?", (body.verdict, key)
            )
            con.execute("UPDATE community_flags SET pending=0 WHERE incident_id=?", (key,))
            if body.verdict == "rejected":
                clear_help(con, key)
        elif action == "flag":
            if not con.execute(
                "INSERT OR IGNORE INTO community_flags(incident_id,user_id,reason) VALUES(?,?,?)",
                (key, uid, body.reason),
            ).rowcount:
                return {"ok": True}
        elif action in ("request", "cancel"):
            if state["need"] == body.need:
                return {"ok": True}
            clear_help(con, key)
            con.execute("UPDATE community_state SET need=? WHERE incident_id=?", (body.need, key))
        else:
            if not state["need"]:
                raise HTTPException(409, "Assistance is not requested.")
            sql = (
                "INSERT OR IGNORE INTO community_offers VALUES (?,?)"
                if action == "offer"
                else "DELETE FROM community_offers WHERE incident_id=? AND user_id=?"
            )
            if not con.execute(sql, (key, uid)).rowcount:
                return {"ok": True}
        if action not in ("offer", "retract"):
            con.execute(
                "UPDATE community_state SET revision=revision+1 WHERE incident_id=?", (key,)
            )
        audit(con, uid, "community", key, action, fields)
    return {"ok": True}
