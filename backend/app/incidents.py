"""Incident reporting, acknowledgement and mission lifecycle."""

from hashlib import sha256
from threading import BoundedSemaphore
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import Field, StrictBool

from .community import clear_help, invalidate_review
from .community import router as community_router
from .db import audit, check_version, history, now, record, transaction, update
from .images import attachment_jpeg, validated_image
from .planning import assign, recommend, reserve
from .resources import Capacity, Id, Latitude, Longitude, Position
from .security import DB, AuditEvent, Payload, User, Versioned, require

router = APIRouter(prefix="/api")
router.include_router(community_router)
Title = Annotated[str, Field(min_length=1, max_length=120)]
Description = Annotated[str, Field(max_length=2000)]
Note = Annotated[str, Field(max_length=500)]
Category = Literal["medical", "flood", "fire", "landslide", "storm", "accident", "other"]
Severity = Literal["low", "medium", "high", "critical"]
TRANSITIONS = {
    "reported": {"acknowledged"},
    "acknowledged": {"resolved"},
    "assigned": {"in_progress", "acknowledged"},
    "in_progress": {"resolved", "acknowledged"},
}


class Report(Position):
    client_id: UUID
    title: Title
    description: Description = ""
    severity: Severity
    sos: StrictBool = False
    people: Capacity = 1
    needs_beds: StrictBool = False
    category: Category = "other"


class Changes(Versioned):
    title: Title | None = None
    description: Description | None = None
    severity: Severity | None = None
    category: Category | None = None
    lat: Latitude | None = None
    lng: Longitude | None = None
    people: Capacity | None = None
    needs_beds: StrictBool | None = None
    status: Literal["acknowledged", "in_progress", "resolved"] | None = None
    note: Note | None = None
    release_vehicle_id: Id | None = None


IncidentStatus = Literal[
    "reported", "acknowledged", "assigned", "in_progress", "withdrawn", "resolved"
]


class Incident(Report):
    id: Id
    reporter_id: Id
    vehicle_id: Id | None
    hospital_id: Id | None
    status: IncidentStatus
    has_image: bool
    created_at: str
    updated_at: str


class Recommendation(Payload):
    incident_id: Id
    vehicle_id: Id | None
    hospital_id: Id | None
    distance_km: float | None
    reason: str


class Assignment(Versioned):
    vehicle_id: Id
    hospital_id: Id | None = None
    note: Note = ""


def visible(row, user):
    if not row or user["role"] not in {"admin", "rescue"} and row["reporter_id"] != user["id"]:
        raise HTTPException(404, "Incident not found.")
    item = dict(row)
    item.pop("request_digest")
    for key in ("has_image", "sos", "needs_beds"):
        item[key] = bool(item[key])
    return item


BASE_QUERY = "SELECT i.*, EXISTS(SELECT 1 FROM images a WHERE a.incident_id=i.id) AS has_image FROM incidents i"


@router.get("/incidents", response_model=list[Incident])
def incidents(con: DB, user: User):
    sql = BASE_QUERY
    args = ()
    if user["role"] not in {"admin", "rescue"}:
        sql += " WHERE reporter_id=?"
        args = (user["id"],)
    return [
        visible(row, user) for row in con.execute(sql + " ORDER BY updated_at DESC,id DESC", args)
    ]


@router.get("/incidents/{key}", response_model=Incident)
def incident(key: int, con: DB, user: User):
    return visible(con.execute(BASE_QUERY + " WHERE i.id=?", (key,)).fetchone(), user)


@router.post("/incidents", response_model=Incident)
def create(body: Report, con: DB, user: User):
    with transaction(con):
        uid = user["id"]
        client = str(body.client_id)
        # Preserve receipts for clients retrying an outstanding pre-category upload.
        omit = {"category"} if body.category == "other" else set()
        digest = sha256(body.model_dump_json(exclude=omit).encode()).hexdigest()
        found = con.execute(
            "SELECT id,request_digest FROM incidents WHERE reporter_id=? AND client_id=?",
            (uid, client),
        ).fetchone()
        if found:
            if found["request_digest"] != digest:
                raise HTTPException(409, "This submission ID was used for another report.")
            return incident(found["id"], con, user)
        stamp = now()
        severity = "critical" if body.sos else body.severity
        key = con.execute(
            "INSERT INTO incidents(client_id,reporter_id,request_digest,title,description,severity,lat,lng,"
            "sos,people,needs_beds,created_at,updated_at,category) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                client,
                uid,
                digest,
                body.title,
                body.description,
                severity,
                body.lat,
                body.lng,
                body.sos,
                body.people,
                body.needs_beds,
                stamp,
                stamp,
                body.category,
            ),
        ).lastrowid
        audit(
            con,
            uid,
            "incident",
            key,
            "reported",
            {
                "severity": severity,
                "sos": body.sos,
                "people": body.people,
                "category": body.category,
            },
        )
        return incident(key, con, user)


def editable(item, user):
    if item["reporter_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Only the reporter or an administrator can edit this report.")
    if item["status"] != "reported":
        raise HTTPException(409, "This report is already under review or closed.")


def transition(con, user, item, status, note, release_id):
    require(user, "rescue", "admin")
    if status not in TRANSITIONS.get(item["status"], set()):
        raise HTTPException(409, "That status change is unavailable. Refresh the incident.")
    release = status == "acknowledged" and item["vehicle_id"] is not None
    if release:
        require(user, "admin")
        if release_id != item["vehicle_id"]:
            raise HTTPException(409, "Check the current assignment before releasing it.")
        if not note:
            raise HTTPException(422, "Explain why the assignment must be released.")
    elif release_id is not None:
        raise HTTPException(409, "The assignment has changed. Refresh the incident.")
    if item["vehicle_id"]:
        vehicle = record(con, "vehicles", item["vehicle_id"])
        if user["role"] != "admin" and vehicle["operator_id"] != user["id"]:
            raise HTTPException(
                403, "Only the assigned operator or an administrator can progress this mission."
            )
        vehicle_status = "unavailable" if status == "resolved" or release else status
        update(con, "vehicles", vehicle["id"], {"status": vehicle_status, "updated_at": now()})
        audit(
            con, user["id"], "vehicle", vehicle["id"], vehicle_status, {"incident_id": item["id"]}
        )
        if (status == "resolved" or release) and item["hospital_id"]:
            reserve(con, user["id"], item["hospital_id"], -item["people"])
    values = {"status": status, "updated_at": now()}
    if release:
        values.update(vehicle_id=None, hospital_id=None)
    if status == "resolved":
        clear_help(con, item["id"])
    update(con, "incidents", item["id"], values)
    audit(
        con,
        user["id"],
        "incident",
        item["id"],
        "assignment_released" if release else status,
        {"note": note},
    )


@router.patch("/incidents/{key}", response_model=Incident)
def amend(key: int, body: Changes, con: DB, user: User):
    changes = body.changed()
    with transaction(con):
        item = incident(key, con, user)
        check_version(item, body.expected_updated_at)
        if "status" in changes:
            if changes.keys() - {"status", "note", "release_vehicle_id"}:
                raise HTTPException(422, "Change the report and its status separately.")
            transition(con, user, item, body.status, body.note or "", body.release_vehicle_id)
        elif changes.keys() & {"note", "release_vehicle_id"}:
            raise HTTPException(422, "Supply a status update with those fields.")
        else:
            editable(item, user)
            if item["sos"] and changes.get("severity", "critical") != "critical":
                raise HTTPException(422, "SOS reports must retain critical priority.")
            update(con, "incidents", key, {**changes, "updated_at": now()})
            invalidate_review(con, key, reset_help=True)
            audit(con, user["id"], "incident", key, "edited", {"fields": list(changes)})
        return incident(key, con, user)


@router.delete("/incidents/{key}", response_model=dict[str, bool])
def withdraw(key: int, con: DB, user: User):
    with transaction(con):
        editable(incident(key, con, user), user)
        clear_help(con, key)
        update(con, "incidents", key, {"status": "withdrawn", "updated_at": now()})
        audit(con, user["id"], "incident", key, "withdrawn")
    return {"ok": True}


@router.get("/incidents/{key}/history", response_model=list[AuditEvent])
def incident_history(key: int, con: DB, user: User):
    incident(key, con, user)
    return history(con, "incident", key)


@router.get("/allocations", response_model=list[Recommendation])
def allocations(con: DB, user: User):
    require(user, "admin", "rescue")
    con.execute("BEGIN")
    try:
        return recommend(con)
    finally:
        con.rollback()


@router.post("/incidents/{key}/assign", response_model=Incident)
def dispatch(key: int, body: Assignment, con: DB, user: User):
    require(user, "admin", "rescue")
    assign(con, user, key, body.vehicle_id, body.hospital_id, body.note, body.expected_updated_at)
    return incident(key, con, user)


image_slots = BoundedSemaphore(2)


def normalize(file):
    with image_slots:
        raw = file.file.read(5 * 1024**2 + 1)
        if len(raw) > 5 * 1024**2:
            raise HTTPException(413, "The image exceeds 5 MiB.")
        return attachment_jpeg(validated_image(raw, file.content_type))


def may_attach(item, user):
    if item["reporter_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(403, "Only the reporter or an administrator can upload an image.")
    if item["status"] in {"resolved", "withdrawn"}:
        raise HTTPException(409, "Cannot attach an image to a closed report.")


@router.post("/incidents/{key}/image", response_model=Incident)
def attach(key: int, file: UploadFile, con: DB, user: User):
    may_attach(incident(key, con, user), user)
    data = normalize(file)
    with transaction(con):
        current = incident(key, con, user)
        may_attach(current, user)
        if current["has_image"]:
            if (
                con.execute("SELECT content FROM images WHERE incident_id=?", (key,)).fetchone()[0]
                == data
            ):
                return current
            raise HTTPException(409, "An image is already attached.")
        con.execute("INSERT INTO images VALUES(?,?)", (key, data))
        update(con, "incidents", key, {"updated_at": now()})
        invalidate_review(con, key)
        audit(con, user["id"], "incident", key, "image_attached")
        return incident(key, con, user)


@router.get(
    "/incidents/{key}/image",
    response_class=Response,
    responses={200: {"content": {"image/jpeg": {}}}},
)
def image(key: int, con: DB, user: User):
    if not incident(key, con, user)["has_image"]:
        raise HTTPException(404, "No image attached.")
    data = con.execute("SELECT content FROM images WHERE incident_id=?", (key,)).fetchone()[0]
    return Response(data, media_type="image/jpeg")
