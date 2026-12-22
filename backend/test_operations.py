"""Role isolation, geographic search and live assignment integration tests."""

from concurrent.futures import ThreadPoolExecutor

import pytest

from backend.app.planning import distance
from backend.testing import (
    HOSPITAL,
    POSITION,
    VEHICLE,
    expect,
    report,
)


def test_distance_boundaries():
    assert distance(POSITION, POSITION) == 0
    assert distance({"lat": 0, "lng": 179.9}, {"lat": 0, "lng": -179.9}) == pytest.approx(
        22.239, abs=0.01
    )
    assert distance({"lat": 90, "lng": 1}, {"lat": -90, "lng": -1}) == pytest.approx(20015, abs=0.2)


def test_hospital_verification_history_and_search(actor):
    citizen = actor("citizen")
    h = actor("hospital", "hospital")
    other = actor("other", "hospital")
    admin = actor("admin", "admin")
    expect(h.post("/api/hospitals", json={**HOSPITAL, "operator_id": 3}), 403)
    expect(h.post("/api/hospitals", json={**HOSPITAL, "available_beds": 13}), 422)
    row = expect(h.post("/api/hospitals", json=HOSPITAL), 201)
    assert not row["verified"]
    assert expect(citizen.get("/api/hospitals")) == []
    assert len(expect(h.get("/api/hospitals"))) == 1
    expect(other.patch("/api/hospitals/1", json={"resources": "Offline"}), 403)
    expect(other.get("/api/hospitals/1/history"), 404)
    expect(h.patch("/api/hospitals/1", json={"verified": True}), 403)
    verified = expect(admin.patch("/api/hospitals/1", json={"verified": True}))
    assert verified["verified"] and verified["beds_updated_at"] == row["beds_updated_at"]
    assert verified["updated_at"] > row["updated_at"]
    expect(h.patch("/api/hospitals/1", json={"total_beds": 3}), 422)
    changed = expect(h.patch("/api/hospitals/1", json={"total_beds": 5, "available_beds": 4}))
    assert changed["updated_at"] > row["updated_at"]
    expect(
        h.patch(
            "/api/hospitals/1",
            json={"expected_updated_at": verified["updated_at"], "available_beds": 0},
        ),
        409,
    )
    assert expect(h.get("/api/hospitals"))[0]["available_beds"] == 4
    assert len(expect(citizen.get("/api/hospitals/1/history"))) == 3
    expect(citizen.get("/api/hospitals?lat=20"), 422)
    assert expect(citizen.get("/api/hospitals?lat=0&lng=0&radius_km=1")) == []
    assert expect(citizen.get("/api/hospitals", params=POSITION))[0]["distance_km"] == 0


def register_vehicle(owner, position=POSITION, name=VEHICLE["name"]):
    row = expect(owner.post("/api/vehicles", json={**VEHICLE, "name": name}), 201)
    assert row["status"] == "unavailable" and row["location_at"] is None
    path = f"/api/vehicles/{row['id']}"
    expect(owner.post(path + "/location", json=position))
    expect(owner.patch(path, json={"status": "available"}))
    return row["id"]


def acknowledge(user, operator, **fields):
    row = expect(user.post("/api/incidents", json=report(**fields)))
    path = f"/api/incidents/{row['id']}"
    expect(operator.patch(path, json={"status": "acknowledged"}))
    return path


def test_vehicle_ownership_and_location_reset(actor):
    owner = actor("owner", "rescue")
    other = actor("other", "rescue")
    admin = actor("admin", "admin")
    expect(owner.post("/api/vehicles", json={**VEHICLE, "operator_id": 2}), 403)
    expect(admin.post("/api/vehicles", json=VEHICLE), 422)
    register_vehicle(owner)
    expect(owner.post("/api/vehicles", json=VEHICLE), 409)
    expect(other.patch("/api/vehicles/1", json={"capacity": 1}), 403)
    expect(other.post("/api/vehicles/1/location", json=POSITION), 403)
    expect(admin.post("/api/vehicles/1/location", json=POSITION), 403)
    expect(owner.patch("/api/vehicles/1", json={"operator_id": 2}), 403)
    reassigned = expect(admin.patch("/api/vehicles/1", json={"operator_id": 2}))
    assert reassigned["status"] == "unavailable" and reassigned["lat"] is None
    expect(owner.post("/api/vehicles/1/location", json=POSITION), 403)
    expect(other.post("/api/vehicles/1/location", json=POSITION))


def test_mission_workflow_beds_and_races(actor, conn):
    citizen = actor("citizen")
    hospital = actor("hospital", "hospital")
    owner = actor("rescue", "rescue")
    other = actor("other", "rescue")
    admin = actor("admin", "admin")
    register_vehicle(owner)
    register_vehicle(other, name="Unit two")
    first = acknowledge(citizen, owner, needs_beds=True, people=6, sos=True)
    second = acknowledge(citizen, owner, needs_beds=True, people=6)
    expect(hospital.post("/api/hospitals", json=HOSPITAL), 201)
    choice = {"vehicle_id": 1, "hospital_id": 1}
    expect(admin.post(first + "/assign", json={"vehicle_id": 1}), 422)
    expect(admin.post(first + "/assign", json=choice), 409)
    expect(admin.patch("/api/hospitals/1", json={"verified": True}))
    plan = expect(admin.get("/api/allocations"))
    assert plan[0]["incident_id"] == 1 and plan[0]["hospital_id"] == 1
    assert plan[1]["vehicle_id"] is None
    expect(other.post(first + "/assign", json=choice), 403)
    # Two simultaneous manual selections for the last beds must serialize.
    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(
            pool.map(
                lambda path, vid: admin.post(
                    path + "/assign", json={"vehicle_id": vid, "hospital_id": 1}
                ),
                (first, second),
                (1, 2),
            )
        )
    assert sorted(r.status_code for r in outcomes) == [200, 409]
    won = next(i for i, r in enumerate(outcomes) if r.status_code == 200)
    path = (first, second)[won]
    operator = (owner, other)[won]
    outsider = (other, owner)[won]
    vehicle = f"/api/vehicles/{won + 1}"
    assert expect(hospital.get("/api/hospitals"))[0]["reserved_beds"] == 6
    expect(hospital.patch("/api/hospitals/1", json={"available_beds": 5}), 422)
    expect(admin.patch("/api/hospitals/1", json={"verified": False}), 409)
    expect(operator.patch(vehicle, json={"status": "available"}), 409)
    expect(operator.patch(path, json={"status": "resolved"}), 409)
    expect(outsider.patch(path, json={"status": "in_progress"}), 403)
    expect(operator.patch(path, json={"status": "in_progress"}))
    assert expect(citizen.get(path))["status"] == "in_progress"
    expect(operator.patch(path, json={"status": "resolved"}))
    assert expect(hospital.get("/api/hospitals"))[0]["reserved_beds"] == 0
    assert (
        conn.execute("SELECT status FROM vehicles WHERE id=?", (won + 1,)).fetchone()[0]
        == "unavailable"
    )
    assert [e["action"] for e in expect(citizen.get(path + "/history"))] == [
        "resolved",
        "in_progress",
        "assigned",
        "acknowledged",
        "reported",
    ]
    assert expect(admin.get("/api/audit"))[0]["action"] == "resolved"


def test_allocation_constraints_priority_and_override(actor, conn):
    owner = actor("owner", "rescue")
    admin = actor("admin", "admin")
    other = actor("other", "rescue")
    register_vehicle(owner)
    register_vehicle(owner, name="Spare")
    register_vehicle(other, position={"lat": 21, "lng": 85}, name="Different area")
    acknowledge(admin, owner, severity="low")
    sos = acknowledge(admin, owner, sos=True)
    acknowledge(admin, owner, people=20)
    plan = expect(admin.get("/api/allocations"))
    assert [p["incident_id"] for p in plan] == [2, 3, 1]
    assert [p["vehicle_id"] for p in plan] == [1, None, 3]
    assert plan[0]["distance_km"] == 0 and plan[2]["distance_km"] > 0
    expect(admin.post("/api/incidents/3/assign", json={"vehicle_id": 1}), 409)
    assert (
        expect(admin.post(sos + "/assign", json={"vehicle_id": 3, "note": "Manual choice"}))[
            "vehicle_id"
        ]
        == 3
    )
    conn.execute("UPDATE vehicles SET location_at='2000-01-01T00:00:00+00:00'")
    assert all(p["vehicle_id"] is None for p in expect(admin.get("/api/allocations")))
    expect(owner.post("/api/incidents/1/assign", json={"vehicle_id": 1}), 409)


def test_stale_beds_and_resource_only_updates(actor, conn):
    owner = actor("owner", "rescue")
    admin = actor("admin", "admin")
    register_vehicle(owner)
    incident = acknowledge(admin, owner, needs_beds=True)
    expect(admin.post("/api/hospitals", json=HOSPITAL), 201)
    conn.execute("UPDATE hospitals SET beds_updated_at='2000-01-01T00:00:00+00:00'")
    expect(admin.patch("/api/hospitals/1", json={"verified": True, "resources": "Water"}))
    assert expect(admin.get("/api/allocations"))[0]["vehicle_id"] is None
    expect(owner.post(incident + "/assign", json={"vehicle_id": 1, "hospital_id": 1}), 409)
    expect(admin.patch("/api/hospitals/1", json={"available_beds": 9}))
    expect(owner.post(incident + "/assign", json={"vehicle_id": 1, "hospital_id": 1}))


@pytest.mark.parametrize("started", [True, False])
def test_releasing_a_mission_requires_admin_reason_and_explicit_vehicle(actor, started):
    owner = actor("owner", "rescue")
    admin = actor("admin", "admin")
    register_vehicle(owner)
    incident = acknowledge(admin, owner, needs_beds=True)
    expect(admin.post("/api/hospitals", json=HOSPITAL), 201)
    expect(admin.patch("/api/hospitals/1", json={"verified": True}))
    expect(owner.post(incident + "/assign", json={"vehicle_id": 1, "hospital_id": 1}))
    if started:
        expect(owner.patch(incident, json={"status": "in_progress"}))
    patch = {"status": "acknowledged", "release_vehicle_id": 1, "note": "Vehicle unavailable"}
    expect(owner.patch(incident, json=patch), 403)
    expect(admin.patch(incident, json={"status": "acknowledged"}), 409)
    expect(admin.patch(incident, json={**patch, "release_vehicle_id": 2}), 409)
    expect(admin.patch(incident, json={**patch, "note": " "}), 422)
    released = expect(admin.patch(incident, json=patch))
    assert (
        released["status"] == "acknowledged"
        and released["vehicle_id"] is None
        and released["hospital_id"] is None
    )
    assert expect(admin.get("/api/hospitals"))[0]["reserved_beds"] == 0
    assert expect(admin.get("/api/vehicles"))[0]["status"] == "unavailable"
    assert expect(admin.get(incident + "/history"))[0]["action"] == "assignment_released"


def test_stale_mission_edit_cannot_release_dispatched_vehicle(actor):
    owner = actor("owner", "rescue")
    admin = actor("admin", "admin")
    vehicle_id = register_vehicle(owner)
    path = acknowledge(actor("resident"), admin)
    version = expect(admin.get(path))["updated_at"]
    expect(
        admin.post(
            path + "/assign", json={"vehicle_id": vehicle_id, "expected_updated_at": version}
        )
    )
    current = expect(owner.patch(path, json={"status": "in_progress"}))
    expect(admin.patch(path, json={"status": "resolved", "expected_updated_at": version}), 409)
    assert expect(admin.get(path)) == current
    assert expect(admin.get("/api/vehicles"))[0]["status"] == "in_progress"


def test_no_vehicle_or_no_free_beds_leaves_mission_unassigned(actor, conn):
    admin = actor("coordinator", "admin")
    owner = actor("ambulance", "rescue")
    incident = acknowledge(admin, owner, needs_beds=True)
    first = expect(admin.get("/api/allocations"))[0]
    assert first["vehicle_id"] is None and "No free operator" in first["reason"]
    register_vehicle(owner)
    expect(admin.post("/api/hospitals", json={**HOSPITAL, "available_beds": 0}), 201)
    expect(admin.patch("/api/hospitals/1", json={"verified": True}))
    second = expect(admin.get("/api/allocations"))[0]
    assert second["hospital_id"] is None and "No verified hospital" in second["reason"]
    expect(owner.post(incident + "/assign", json={"vehicle_id": 1, "hospital_id": 1}), 409)
    assert expect(admin.get(incident))["status"] == "acknowledged"
    assert conn.execute("SELECT reserved_beds FROM hospitals").fetchone()[0] == 0
    assert conn.execute("SELECT status FROM vehicles").fetchone()[0] == "available"
