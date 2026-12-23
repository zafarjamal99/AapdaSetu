"""Independent API tests with temporary databases; external services replaced by fixtures."""

from contextlib import closing
from datetime import UTC, datetime, timedelta

import httpx
import numpy as np
import pytest
from fastapi import HTTPException

from backend.app.db import connect, transaction
from backend.app.intelligence import provider, roads, vision, weather
from backend.app.security import change_role
from backend.testing import image_bytes
from scripts import fetch_model

WHO = {"email": "tests@example.org", "password": "For fixture use only 71"}
AREA = {"lat": 0.0, "lng": 1.0, "radius_m": 100, "description": "Bridge closed", "kind": "closure"}
JOURNEY = {"start": {"lat": 0, "lng": 0}, "end": {"lat": 0, "lng": 2}}
POINT = {"lat": 20.3, "lng": 85.82}


@pytest.fixture
def client(server, monkeypatch):
    for name in provider.DEFAULTS:
        monkeypatch.delenv(f"AAPDA_{name}_URL", raising=False)
    weather.cache.clear()
    provider.route_calls.clear()
    provider.weather_calls.clear()
    return server


@pytest.fixture
def citizen(client):
    assert client.post("/api/register", json=WHO).status_code == 201
    return client


def promote(client):
    key = client.get("/api/me").json()["id"]
    with closing(connect(client.app.state.settings.db)) as con, transaction(con):
        change_role(con, None, key, "rescue")
    assert client.post("/api/login", json=WHO).status_code == 200


def test_auth_before_access(client):
    assert client.get("/api/weather", params=POINT).status_code == 401
    assert client.get("/api/hazards").status_code == 401
    assert client.post("/api/routes", json=JOURNEY).status_code == 401
    assert (
        client.post("/api/vision", files={"file": ("x.png", b"bad", "image/png")}).status_code
        == 401
    )


def test_invalid_coordinates(citizen):
    assert citizen.get("/api/weather", params={"lat": "nan", "lng": 2}).status_code == 422
    assert (
        citizen.post("/api/routes", json={**JOURNEY, "start": {"lat": 91, "lng": 0}}).status_code
        == 422
    )
    assert citizen.post("/api/routes", json={"start": POINT, "end": POINT}).status_code == 422
    assert (
        citizen.post("/api/routes", json={**JOURNEY, "url": "https://example.org"}).status_code
        == 422
    )


def test_hazard_rights_validation_and_history(citizen):
    assert citizen.post("/api/hazards", json=AREA).status_code == 403
    assert citizen.delete("/api/hazards/1").status_code == 403
    promote(citizen)
    for values in [{"radius_m": -1}, {"radius_m": True}, {"kind": "flood"}, {"description": " "}]:
        assert citizen.post("/api/hazards", json={**AREA, **values}).status_code == 422
    area = citizen.post("/api/hazards", json=AREA).json()
    assert citizen.get("/api/hazards").json() == [area]
    key = area["id"]
    assert citizen.delete(f"/api/hazards/{key}").json() == {"cleared": True}
    assert citizen.get("/api/hazards").json() == []
    assert citizen.delete(f"/api/hazards/{key}").status_code == 404
    with closing(connect(citizen.app.state.settings.db)) as con:
        events = con.execute("SELECT action FROM audit_log WHERE entity='hazard' ORDER BY id")
        assert [row[0] for row in events] == ["published", "cleared"]


def test_routes_rescreened_after_operator_change(citizen, monkeypatch):
    def fixture(name, base, path, params):
        assert name == "OSRM" and "/driving/0.000000,0.000000;2.000000,0.000000" in path
        assert params["alternatives"] == "true"
        return {
            "code": "Ok",
            "routes": [
                {"duration": 300, "distance": 10000, "geometry": {"coordinates": [[0, 0], [2, 0]]}},
                {
                    "duration": 500,
                    "distance": 15000,
                    "geometry": {"coordinates": [[0, 0], [1, 1], [2, 0]]},
                },
            ],
        }

    monkeypatch.setattr(provider, "get_json", fixture)
    promote(citizen)
    area = citizen.post("/api/hazards", json=AREA).json()
    caution = citizen.post("/api/hazards", json={**AREA, "lat": 1, "kind": "hazard"}).json()

    def routes():
        return citizen.post("/api/routes", json=JOURNEY).json()["routes"]

    before = routes()
    assert before[0]["duration_s"] == 500 and before[0]["hazards"] == [caution]
    assert not before[0]["blocked"]
    assert before[1]["blocked"] and before[1]["hazards"] == [area]
    assert citizen.delete(f"/api/hazards/{area['id']}").is_success
    after = routes()
    assert after[0]["duration_s"] == 300 and not after[0]["hazards"]
    assert not any(route["blocked"] for route in after)


def test_antimeridian_and_duplicate_points():
    points = [roads.Point(lat=0, lng=v) for v in (179, 179, -179)]
    crossing = roads.HazardInput(**{**AREA, "lng": 180})
    far = roads.HazardInput(**AREA)
    end = roads.HazardInput(**{**AREA, "lng": -179.0004})
    assert roads.intersections(points, [far, crossing, end]) == [crossing, end]


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ({"code": "NoRoute"}, 422),
        ({"code": "Ok", "routes": []}, 502),
        ({"code": "Ok", "routes": [{"geometry": {"coordinates": [[0, 0], [0, 99]]}}]}, 502),
    ],
)
def test_unusable_routes(citizen, monkeypatch, value, expected):
    monkeypatch.setattr(provider, "get_json", lambda *args: value)
    assert citizen.post("/api/routes", json=JOURNEY).status_code == expected


def forecast_fixture(stale=False):
    valid = datetime.now(UTC) - timedelta(hours=3 if stale else 0)
    return {
        "current": {
            "time": valid.strftime("%Y-%m-%dT%H:%M"),
            "temperature_2m": 17,
            "interval": 900,
            "rain": 1.5,
            "wind_speed_10m": 10,
        },
        "daily": {
            "time": [(valid.date() + timedelta(days=n)).isoformat() for n in range(3)],
            "temperature_2m_min": [10, 11, 12],
            "temperature_2m_max": [18, 17, 20],
            "rain_sum": [1.6, 1, None],
        },
    }


def test_weather_cache_rounding_and_discharge(citizen, monkeypatch):
    calls = []

    def fixture(name, base, path, params):
        calls.append(name)
        assert params["latitude"] == 20.3
        if name == "WEATHER":
            return forecast_fixture()
        today = datetime.now(UTC).date()
        return {
            "latitude": 20.3,
            "longitude": 85.8,
            "daily": {
                "time": [(today + timedelta(days=n)).isoformat() for n in range(-2, 3)],
                "river_discharge": [None, 8.4, 6.2, 5.9, 5.4],
            },
        }

    monkeypatch.setattr(provider, "get_json", fixture)
    result = citizen.get("/api/weather", params={**POINT, "lat": 20.302}).json()
    assert not result["stale"] and result["interval_minutes"] == 15
    assert result["flood"]["change_m3s"] == -2.2 and result["forecast"][-1]["rain_mm"] is None
    assert result == citizen.get("/api/weather", params=POINT).json()
    assert sorted(calls) == ["FLOOD", "WEATHER"]


def test_weather_partial_availability(citizen, monkeypatch):
    def unavailable(name, *args):
        if name == "FLOOD":
            raise HTTPException(503, "offline")
        return forecast_fixture(stale=True)

    monkeypatch.setattr(provider, "get_json", unavailable)
    result = citizen.get("/api/weather", params=POINT).json()
    assert result["stale"] and result["flood"] is None


def test_weather_malformed_and_retry(citizen, monkeypatch):
    calls = []

    def unavailable(*args):
        calls.append(args[0])
        raise httpx.ReadTimeout("provider timeout")

    monkeypatch.setenv("AAPDA_FLOOD_URL", "")
    monkeypatch.setattr(provider, "read_response", unavailable)
    assert citizen.get("/api/weather", params=POINT).status_code == 502
    assert len(calls) == 2
    malformed = forecast_fixture()
    malformed["current"]["temperature_2m"] = None
    monkeypatch.setattr(provider, "read_response", lambda *args: malformed)
    assert citizen.get("/api/weather", params=POINT).status_code == 502


def test_provider_rate_limit(citizen, monkeypatch):
    monkeypatch.setattr(provider, "read_response", lambda *args: {"code": "NoRoute"})
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 422
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 429


def test_overload_keeps_reporting_available(citizen, monkeypatch):
    monkeypatch.setattr(weather.weather_slots, "acquire", lambda **kwargs: False)
    assert citizen.get("/api/weather", params=POINT).status_code == 503
    assert citizen.get("/api/incidents").status_code == 200


@pytest.mark.parametrize(
    ("status", "raw", "expected"),
    [
        (429, b"{}", 503),
        (400, b'{"code":"NoSegment"}', 422),
        (200, b"[1,2]", 502),
        (200, bytes(2_000_001), 502),
    ],
)
def test_upstream_error_handling(citizen, monkeypatch, status, raw, expected):
    def stream(method, url, **kwargs):
        assert kwargs["headers"]["User-Agent"].startswith("AapdaSetu/")
        transport = httpx.MockTransport(
            lambda request: httpx.Response(status, stream=httpx.ByteStream(raw), request=request)
        )
        return httpx.Client(transport=transport).stream(method, url)

    monkeypatch.setattr(provider.httpx, "stream", stream)
    assert citizen.post("/api/routes", json=JOURNEY).status_code == expected


def test_production_disables_implicit_external_requests(citizen, monkeypatch):
    monkeypatch.setenv("AAPDA_ENV", "production")
    assert citizen.get("/api/weather", params=POINT).status_code == 503
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 503
    monkeypatch.setenv("AAPDA_OSRM_URL", "https://user:pass@example.com")
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 503


def test_invalid_uploads(citizen):
    for data, mime, code in [
        (b"unreadable", "image/jpeg", 415),
        (image_bytes(), "image/jpeg", 415),
        (image_bytes(size=(16500, 1)), "image/png", 413),
        (bytes(vision.LIMIT + 1), "image/png", 413),
    ]:
        assert (
            citizen.post("/api/vision", files={"file": ("photo", data, mime)}).status_code == code
        )


def test_vision_bgr_and_attachment_resize():
    from backend.app.images import attachment_jpeg, validated_image

    pixels = np.full((2, 5120, 3), (255, 0, 0), dtype=np.uint8)
    encoded = attachment_jpeg(pixels)
    assert validated_image(encoded, "image/jpeg").shape == (1, 2560, 3)
    blob, _, _, _ = vision.preprocess(encoded, "image/jpeg")
    assert blob[0, 0, 0, 0] > 250 and blob[0, 2, 0, 0] < 5


def test_model_bounds_and_orientation():
    with pytest.raises(ValueError, match="Unexpected YOLOX"):
        fetch_model.verified(b"modified")
    for fmt in ("JPEG", "PNG"):
        _, width, height, _ = vision.preprocess(
            image_bytes(fmt, (100, 20), 6), f"image/{fmt.lower()}"
        )
        assert (width, height) == (20, 100)
    assert len(vision.CLASSES) == 80
    output = np.zeros((len(vision.anchors()), 85))
    output[0] = output[1] = [1, 1, 1, 1, 0.9, 0.8] + [0] * 79
    output[1, 0] = 0
    boxes = vision.decode(output, 32, 32, np.array([1.0, 1.0]))
    assert len(boxes) == 1 and boxes[0].confidence == pytest.approx(0.72)
    assert boxes[0].x == 0 and boxes[0].y == 0


def test_image_analysis_unavailable(citizen, monkeypatch):
    def missing():
        raise FileNotFoundError

    monkeypatch.setattr(vision, "load_model", missing)
    upload = {"file": ("empty.png", image_bytes(), "image/png")}
    assert citizen.post("/api/vision", files=upload).status_code == 503
    with vision.slots:
        assert citizen.post("/api/vision", files=upload).status_code == 429


@pytest.mark.skipif(
    not fetch_model.MODEL.is_file(), reason="Run python scripts/fetch_model.py to install YOLOX"
)
def test_cpu_inference_on_blank_image(citizen):
    result = citizen.post("/api/vision", files={"file": ("empty.png", image_bytes(), "image/png")})
    assert result.status_code == 200
    data = result.json()
    assert data["width"] == 64 and data["height"] == 64 and data["inference_ms"] > 0
    assert data["detections"] == [] and "YOLOX" in data["model"]


def test_road_retry_after_transient_failure_is_spaced(citizen, monkeypatch):
    calls = []

    def respond(*args):
        calls.append(args[0])
        if len(calls) == 1:
            raise httpx.ReadTimeout("temporary timeout")
        return {"code": "NoSegment"}

    monkeypatch.setattr(provider, "read_response", respond)
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 422
    assert len(calls) == 2
    assert citizen.post("/api/routes", json=JOURNEY).status_code == 429
    assert len(calls) == 2
