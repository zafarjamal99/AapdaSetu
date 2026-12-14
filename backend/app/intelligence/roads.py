"""OSRM road alternatives, checked against active operator-published areas."""

from datetime import datetime
from typing import Annotated, Literal

import numpy as np
from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel, Field, FiniteFloat

from ..db import audit, now, transaction
from ..security import DB, Payload, User, require
from . import provider

router = APIRouter()
EARTH_M = 6_371_008.8
ACTIVE = (
    "SELECT id,lat,lng,kind,description,radius_m,created_at FROM hazards WHERE cleared_at IS NULL"
)


class Point(Payload):
    lat: float = Field(ge=-90, le=90, strict=True)
    lng: float = Field(ge=-180, le=180, strict=True)


class HazardInput(Point):
    kind: Literal["closure", "hazard"]
    radius_m: int = Field(ge=20, le=5000, strict=True)
    description: str = Field(min_length=1, max_length=180)


class Hazard(HazardInput):
    id: int
    created_at: datetime


class Journey(Payload):
    start: Point
    end: Point


class Route(BaseModel):
    distance_m: FiniteFloat = Field(gt=0)
    duration_s: FiniteFloat = Field(gt=0)
    points: list[Point]
    hazards: list[Hazard]
    blocked: bool


class Alternatives(BaseModel):
    source: str
    fetched_at: datetime
    routes: list[Route]


@router.get("/hazards")
def hazards(user: User, con: DB) -> list[Hazard]:
    return [Hazard(**row) for row in con.execute(ACTIVE + " ORDER BY id DESC")]


@router.post("/hazards", status_code=201)
def publish(body: HazardInput, user: User, con: DB) -> Hazard:
    """Publish a road closure or caution area to every signed-in user."""
    require(user, "admin", "rescue")
    with transaction(con):
        key = con.execute(
            "INSERT INTO hazards(lat,lng,kind,radius_m,description,created_at) "
            "VALUES (:lat,:lng,:kind,:radius_m,:description,:created_at)",
            {**body.model_dump(), "created_at": now()},
        ).lastrowid
        audit(
            con,
            user["id"],
            "hazard",
            key,
            "published",
            {"kind": body.kind, "radius_m": body.radius_m},
        )
        return Hazard(**con.execute(ACTIVE + " AND id=?", (key,)).fetchone())


@router.delete("/hazards/{key}")
def clear(key: Annotated[int, Path(gt=0, le=2**63 - 1)], user: User, con: DB) -> dict[str, bool]:
    require(user, "admin", "rescue")
    with transaction(con):
        if not con.execute(
            "UPDATE hazards SET cleared_at=? WHERE id=? AND cleared_at IS NULL",
            (now(), key),
        ).rowcount:
            raise HTTPException(404, "No active hazard at this ID.")
        audit(con, user["id"], "hazard", key, "cleared")
    return {"cleared": True}


def vectors(points):
    lat, lng = np.radians([(p.lat, p.lng) for p in points]).T
    return np.column_stack((np.cos(lat) * np.cos(lng), np.cos(lat) * np.sin(lng), np.sin(lat)))


def intersections(points, areas):
    """Compare each circle against all great-circle segments, including endpoints.

    A point projects between A and B if its dot product with each endpoint's
    inward tangent is positive. Then use the great circle cross-track distance.
    Chord checks handle endpoint minima and repeated vertices.
    """
    if not areas:
        return []
    line = vectors(points)
    a, b = line[:-1], line[1:]
    normals = np.cross(a, b)
    lengths = np.linalg.norm(normals, axis=1)
    normals /= np.where(lengths[:, None] > 1e-15, lengths[:, None], 1)
    from_a = np.cross(normals, a)
    from_b = np.cross(b, normals)
    matches = []
    for area, p in zip(areas, vectors(areas), strict=True):
        angle = area.radius_m / EARTH_M
        if np.any(line @ p >= np.cos(angle)):
            matches.append(area)
            continue
        inside = (from_a @ p > 0) & (from_b @ p > 0) & (lengths > 1e-15)
        if np.any(inside & (np.abs(normals @ p) <= np.sin(angle))):
            matches.append(area)
    return matches


def candidate(record, areas):
    coords = record["geometry"]["coordinates"]
    if not isinstance(coords, list) or not 2 <= len(coords) <= 30_000:
        raise ValueError
    points = [Point(lng=lng, lat=lat) for lng, lat in coords]
    hits = intersections(points, areas)
    return Route(
        distance_m=record["distance"],
        duration_s=record["duration"],
        points=points,
        hazards=hits,
        blocked=any(h.kind == "closure" for h in hits),
    )


@router.post("/routes")
def routes(body: Journey, user: User, con: DB) -> Alternatives:
    """Request road alternatives. Local closure screening cannot certify a route."""
    coords = ";".join(f"{p.lng:.6f},{p.lat:.6f}" for p in (body.start, body.end))
    if body.start == body.end:
        raise HTTPException(422, "Choose distinct start and destination points.")
    data = provider.get_json(
        "OSRM",
        provider.endpoint("OSRM"),
        f"/route/v1/driving/{coords}",
        {
            "overview": "full",
            "geometries": "geojson",
            "alternatives": "true",
            "radiuses": "500;500",
        },
    )
    if data.get("code") in ("NoSegment", "NoRoute"):
        raise HTTPException(422, "No connecting road found. Select points nearer a mapped road.")
    areas = hazards(user, con)
    try:
        if data["code"] != "Ok" or not 1 <= len(data["routes"]) <= 10:
            raise ValueError
        paths = [candidate(record, areas) for record in data["routes"]]
    except (TypeError, ValueError, KeyError, OverflowError):
        raise HTTPException(502, "The routing provider returned an unusable route.") from None
    paths.sort(key=lambda path: (path.blocked, len(path.hazards), path.duration_s))
    return Alternatives(
        source="OSRM · © OpenStreetMap contributors", fetched_at=now(), routes=paths
    )
