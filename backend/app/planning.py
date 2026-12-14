"""Advisory dispatch. Never treat straight-line distances as road routes or ETAs."""

from datetime import UTC, datetime, timedelta
from math import asin, cos, radians, sin, sqrt

from fastapi import HTTPException

from .db import audit, check_version, now, record, transaction, update

SEVERITY = ("critical", "high", "medium", "low")
POSITION_TTL = timedelta(minutes=30)
BEDS_TTL = timedelta(hours=24)


def distance(a, b):
    """Great-circle distance in km on a mean-radius sphere."""
    x, y = radians(a["lat"]), radians(b["lat"])
    z = radians(a["lng"] - b["lng"])
    hav = sin((x - y) / 2) ** 2 + cos(x) * cos(y) * sin(z / 2) ** 2
    return 12742 * asin(sqrt(min(1, hav)))


def fresh(value, ttl, at):
    return bool(value) and timedelta(0) <= at - datetime.fromisoformat(value) <= ttl


def can_transport(vehicle, count, busy, at):
    return (
        vehicle["status"] == "available"
        and vehicle["operator_id"] not in busy
        and vehicle["capacity"] >= count
        and fresh(vehicle["location_at"], POSITION_TTL, at)
    )


def can_admit(hospital, count, at):
    return (
        hospital["verified"]
        and hospital["available_beds"] - hospital["reserved_beds"] >= count
        and fresh(hospital["beds_updated_at"], BEDS_TTL, at)
    )


def busy_operators(con):
    return {
        row[0]
        for row in con.execute(
            "SELECT operator_id FROM vehicles WHERE status IN ('assigned','in_progress')"
        )
    }


def recommend(con):
    """Priority-ordered greedy minimization with local reservations for the batch.

    For each incident, pick the minimum combined vehicle-to-site and site-to-bed
    distance among feasible pairs. The two legs are independent for a fixed
    incident, so separate minima suffice. This is not a global fleet optimum.
    """
    at = datetime.now(UTC)
    queue = sorted(
        con.execute("SELECT * FROM incidents WHERE status='acknowledged'"),
        key=lambda i: (SEVERITY.index(i["severity"]), not i["sos"], i["created_at"], i["id"]),
    )
    fleet = list(con.execute("SELECT * FROM vehicles WHERE status='available'"))
    hospitals = [dict(h) for h in con.execute("SELECT * FROM hospitals WHERE verified=1")]
    busy = busy_operators(con)
    proposals = []
    for row in queue:
        count = row["people"]
        result = dict(incident_id=row["id"], vehicle_id=None, hospital_id=None, distance_km=None)
        proposals.append(result)
        vehicle = min(
            (v for v in fleet if can_transport(v, count, busy, at)),
            key=lambda v: (distance(v, row), v["capacity"], v["id"]),
            default=None,
        )
        if vehicle is None:
            result["reason"] = (
                "No free operator with a suitable vehicle and a position from the last 30 minutes."
            )
            continue
        km = distance(vehicle, row)
        if row["needs_beds"]:
            hospital = min(
                (h for h in hospitals if can_admit(h, count, at)),
                key=lambda h: (distance(h, row), h["id"]),
                default=None,
            )
            if hospital is None:
                result["reason"] = (
                    f"No verified hospital reported {count} free beds in the last 24 hours."
                )
                continue
            hospital["reserved_beds"] += count
            km += distance(hospital, row)
            result["hospital_id"] = hospital["id"]
        busy.add(vehicle["operator_id"])
        result.update(
            vehicle_id=vehicle["id"],
            distance_km=round(km, 3),
            reason=(
                f"{row['severity'].capitalize()} priority · nearest eligible vehicle "
                f"({count}/{vehicle['capacity']} seats)"
                + (
                    f" and nearest verified hospital with {count} free beds"
                    if row["needs_beds"]
                    else ""
                )
                + ". Straight-line estimate only."
            ),
        )
    return proposals


def assign(con, user, key, vehicle_id, hospital_id, note, expected_updated_at):
    """Recheck all constraints under one lock; recommendations are never binding."""
    with transaction(con):
        at = datetime.now(UTC)
        item = record(con, "incidents", key)
        check_version(item, expected_updated_at)
        if item["status"] != "acknowledged":
            raise HTTPException(409, "Only acknowledged incidents can be assigned.")
        vehicle = record(con, "vehicles", vehicle_id)
        if user["role"] != "admin" and vehicle["operator_id"] != user["id"]:
            raise HTTPException(403, "Choose a vehicle assigned to your account.")
        if not can_transport(vehicle, item["people"], busy_operators(con), at):
            raise HTTPException(
                409,
                "Check vehicle availability, operator workload, capacity and location freshness.",
            )
        if item["needs_beds"]:
            if hospital_id is None:
                raise HTTPException(422, "Select a verified hospital.")
            hospital = record(con, "hospitals", hospital_id)
            if not can_admit(hospital, item["people"], at):
                raise HTTPException(
                    409, "Check hospital verification, available beds and update time."
                )
            reserve(con, user["id"], hospital_id, item["people"])
        elif hospital_id is not None:
            raise HTTPException(422, "This incident does not request hospital beds.")
        changes = {"vehicle_id": vehicle_id, "hospital_id": hospital_id, "status": "assigned"}
        stamp = now()
        update(con, "incidents", key, {**changes, "updated_at": stamp})
        update(con, "vehicles", vehicle_id, {"status": "assigned", "updated_at": stamp})
        audit(con, user["id"], "incident", key, "assigned", {**changes, "note": note})
        audit(con, user["id"], "vehicle", vehicle_id, "assigned", {"incident_id": key})


def reserve(con, actor, hospital_id, delta):
    current = record(con, "hospitals", hospital_id)
    update(con, "hospitals", hospital_id, {"reserved_beds": current["reserved_beds"] + delta})
    audit(
        con,
        actor,
        "hospital",
        hospital_id,
        "reserved" if delta > 0 else "released",
        {"beds": abs(delta)},
    )
