"""Operator-maintained resource inventories."""

import sqlite3
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field, StrictBool

from .db import audit, check_version, history, now, record, transaction, update
from .planning import distance
from .security import DB, AuditEvent, Payload, User, Versioned, operator, require

router = APIRouter(prefix="/api")
Name = Annotated[str, Field(min_length=1, max_length=100)]
Latitude = Annotated[float, Field(strict=True, ge=-90, le=90)]
Longitude = Annotated[float, Field(strict=True, ge=-180, le=180)]
Beds = Annotated[int, Field(strict=True, ge=0, le=100000)]
Capacity = Annotated[int, Field(strict=True, ge=1, le=1000)]
Id = Annotated[int, Field(strict=True, gt=0, le=2**53 - 1)]
Resources = Annotated[str, Field(max_length=500)]


class Position(Payload):
    lat: Latitude
    lng: Longitude


class Hospital(Position):
    name: Name
    total_beds: Beds
    available_beds: Beds
    resources: Resources = ""
    operator_id: Id | None = None


class HospitalChanges(Versioned):
    total_beds: Beds | None = None
    available_beds: Beds | None = None
    resources: Resources | None = None
    operator_id: Id | None = None
    verified: StrictBool | None = None


class Vehicle(Payload):
    name: Name
    capacity: Capacity
    operator_id: Id | None = None


class VehicleChanges(Versioned):
    status: Literal["available", "unavailable"] | None = None
    capacity: Capacity | None = None
    operator_id: Id | None = None


class LocationUpdate(Position, Versioned):
    pass


class HospitalRecord(Hospital):
    id: Id
    operator_id: Id
    reserved_beds: Beds
    verified: bool
    beds_updated_at: str
    updated_at: str
    distance_km: float | None = None


class VehicleRecord(Vehicle):
    id: Id
    operator_id: Id
    status: Literal["available", "unavailable", "assigned", "in_progress"]
    lat: Latitude | None
    lng: Longitude | None
    location_at: str | None
    updated_at: str


def owns(user, row):
    if user["role"] != "admin" and row["operator_id"] != user["id"]:
        raise HTTPException(
            403, "Only the assigned operator or an administrator can update this record."
        )


def visible_hospital(row, user):
    item = dict(row)
    item["verified"] = bool(item["verified"])
    if not item["verified"] and user["role"] != "admin" and item["operator_id"] != user["id"]:
        raise HTTPException(404, "Hospital not found.")
    return item


def validate_beds(values):
    if not values.get("reserved_beds", 0) <= values["available_beds"] <= values["total_beds"]:
        raise HTTPException(
            422, "Available beds must cover reservations and cannot exceed total beds."
        )


@router.get("/hospitals", response_model=list[HospitalRecord], response_model_exclude_none=True)
def hospitals(
    con: DB,
    user: User,
    lat: float | None = Query(None, ge=-90, le=90),
    lng: float | None = Query(None, ge=-180, le=180),
    radius_km: float | None = Query(None, gt=0, le=21000),
):
    if (lat is None) != (lng is None) or (lat is None and radius_km is not None):
        raise HTTPException(422, "Provide both latitude and longitude for distance search.")
    sql = "SELECT * FROM hospitals WHERE (verified=1 OR operator_id=? OR ?='admin')"
    params = [user["id"], user["role"]]
    if radius_km is not None:
        # Conservative latitude bound before computing the spherical distance.
        pad = radius_km / 110
        sql += " AND lat BETWEEN ? AND ?"
        params.extend([lat - pad, lat + pad])
    rows = [visible_hospital(row, user) for row in con.execute(sql + " ORDER BY name", params)]
    if lat is not None:
        point = {"lat": lat, "lng": lng}
        for row in rows:
            row["distance_km"] = distance(point, row)
        rows = sorted(
            (row for row in rows if radius_km is None or row["distance_km"] <= radius_km),
            key=lambda row: row["distance_km"],
        )
    return rows


@router.post(
    "/hospitals", status_code=201, response_model=HospitalRecord, response_model_exclude_none=True
)
def add_hospital(body: Hospital, con: DB, user: User):
    require(user, "hospital", "admin")
    validate_beds(body.model_dump())
    with transaction(con):
        owner = body.operator_id or user["id"]
        if body.operator_id is not None:
            require(user, "admin")
            operator(con, owner, "hospital")
        stamp = now()
        key = con.execute(
            "INSERT INTO hospitals(name,operator_id,lat,lng,total_beds,available_beds,resources,updated_at,beds_updated_at) "
            "VALUES (?,?,?,?,?,?,?,?,?)",
            (
                body.name,
                owner,
                body.lat,
                body.lng,
                body.total_beds,
                body.available_beds,
                body.resources,
                stamp,
                stamp,
            ),
        ).lastrowid
        audit(
            con,
            user["id"],
            "hospital",
            key,
            "registered",
            body.model_dump(exclude={"lat", "lng", "operator_id"}),
        )
        return visible_hospital(record(con, "hospitals", key), user)


@router.patch("/hospitals/{key}", response_model=HospitalRecord, response_model_exclude_none=True)
def amend_hospital(key: int, body: HospitalChanges, con: DB, user: User):
    require(user, "admin", "hospital")
    changes = body.changed()
    with transaction(con):
        row = record(con, "hospitals", key)
        owns(user, row)
        check_version(row, body.expected_updated_at)
        if "verified" in changes or "operator_id" in changes:
            require(user, "admin")
            if "operator_id" in changes:
                operator(con, body.operator_id, "hospital")
            if body.verified is False and row["reserved_beds"]:
                raise HTTPException(409, "Resolve active missions before revoking verification.")
        validate_beds({**row, **changes})
        # Only an explicit bed availability report refreshes its dispatch TTL.
        if "available_beds" in changes:
            changes["beds_updated_at"] = now()
        update(con, "hospitals", key, changes)
        audit(con, user["id"], "hospital", key, "updated", changes)
        return visible_hospital(record(con, "hospitals", key), user)


@router.get("/hospitals/{key}/history", response_model=list[AuditEvent])
def hospital_history(key: int, con: DB, user: User):
    visible_hospital(record(con, "hospitals", key), user)
    return history(con, "hospital", key)


@router.get("/vehicles", response_model=list[VehicleRecord])
def vehicles(con: DB, user: User):
    require(user, "admin", "rescue")
    return [dict(row) for row in con.execute("SELECT * FROM vehicles ORDER BY name")]


@router.post("/vehicles", status_code=201, response_model=VehicleRecord)
def add_vehicle(body: Vehicle, con: DB, user: User):
    require(user, "admin", "rescue")
    with transaction(con):
        owner = body.operator_id or user["id"]
        if owner != user["id"]:
            require(user, "admin")
        operator(con, owner, "rescue")
        try:
            key = con.execute(
                "INSERT INTO vehicles(name,capacity,operator_id,updated_at) VALUES(?,?,?,?)",
                (body.name, body.capacity, owner, now()),
            ).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, "A vehicle with this name is already registered.") from None
        audit(
            con,
            user["id"],
            "vehicle",
            key,
            "registered",
            {"operator_id": owner, "capacity": body.capacity},
        )
        return record(con, "vehicles", key)


@router.patch("/vehicles/{key}", response_model=VehicleRecord)
def amend_vehicle(key: int, body: VehicleChanges, con: DB, user: User):
    require(user, "rescue", "admin")
    changes = body.changed()
    with transaction(con):
        row = record(con, "vehicles", key)
        owns(user, row)
        check_version(row, body.expected_updated_at)
        if row["status"] not in {"available", "unavailable"}:
            raise HTTPException(409, "Complete the assigned mission before changing the vehicle.")
        if "operator_id" in changes:
            require(user, "admin")
            operator(con, body.operator_id, "rescue")
            if row["operator_id"] != body.operator_id:
                changes.update(lat=None, lng=None, location_at=None, status="unavailable")
        update(con, "vehicles", key, {**changes, "updated_at": now()})
        audit(
            con,
            user["id"],
            "vehicle",
            key,
            "updated",
            {k: v for k, v in changes.items() if k not in {"lat", "lng", "location_at"}},
        )
        return record(con, "vehicles", key)


@router.post("/vehicles/{key}/location", response_model=VehicleRecord)
def report_position(key: int, body: LocationUpdate, con: DB, user: User):
    require(user, "rescue")
    with transaction(con):
        row = record(con, "vehicles", key)
        owns(user, row)
        check_version(row, body.expected_updated_at)
        timestamp = now()
        update(
            con,
            "vehicles",
            key,
            {**body.changed(), "location_at": timestamp, "updated_at": timestamp},
        )
        audit(con, user["id"], "vehicle", key, "location_updated")
        return record(con, "vehicles", key)
