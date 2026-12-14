"""First-party accounts and revocable, opaque browser sessions."""

import re
import secrets
import sqlite3
import time
from hashlib import sha256
from threading import BoundedSemaphore
from typing import Annotated, Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator

from .db import Connection, audit, db, history, now, record, transaction

router = APIRouter(prefix="/api")
Role = Literal["citizen", "admin", "hospital", "rescue"]
DB = Annotated[Connection, Depends(db)]
SESSION_SECONDS = 12 * 3600
hashes = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=2)
dummy_hash = hashes.hash(secrets.token_hex(32))
hash_slots = BoundedSemaphore(4)


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, str_strip_whitespace=True)


class Versioned(Payload):
    expected_updated_at: str | None = Field(default=None, min_length=1, max_length=48)

    def changed(self):
        values = self.model_dump(exclude_unset=True, exclude={"expected_updated_at"})
        if not values or None in values.values():
            raise HTTPException(422, "Provide at least one change without null values.")
        return values


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(max_length=254)
    password: str = Field(min_length=12, max_length=128, repr=False)

    @field_validator("email")
    @classmethod
    def valid_email(cls, email):
        email = email.strip().lower()
        if not re.fullmatch(
            r"[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+",
            email,
        ):
            raise ValueError("Invalid email address.")
        return email

    @field_validator("password")
    @classmethod
    def valid_password(cls, value):
        if not value.strip():
            raise ValueError("Password cannot be blank.")
        return value


class Account(Payload):
    id: int
    email: str
    role: Role


class AuditEvent(Payload):
    id: int
    actor_id: int | None
    entity: str
    entity_id: int
    action: str
    changes: dict
    created_at: str


class RoleChange(Payload):
    role: Role


def token_hash(token):
    return sha256(token.encode()).hexdigest()


def cookie_hash(request):
    return token_hash(request.cookies.get(request.app.state.settings.cookie, ""))


def current_user(request: Request, con: DB):
    digest = cookie_hash(request)
    user = con.execute(
        "SELECT u.id,u.email,u.role FROM users u JOIN sessions s ON u.id=s.user_id "
        "WHERE s.digest=? AND s.expires_at>?",
        (digest, int(time.time())),
    ).fetchone()
    if user is None:
        raise HTTPException(401, "Session expired. Sign in again.")
    if request.headers.get("X-Account-Id", str(user["id"])) != str(user["id"]):
        raise HTTPException(403, "Sign in with the original account before syncing.")
    con.identity = (digest, user["id"], user["role"])
    return dict(user)


User = Annotated[dict, Depends(current_user)]


def require(user, *roles):
    if user["role"] not in roles:
        raise HTTPException(403, "Your role does not permit this action.")


def operator(con, key, role):
    if not con.execute("SELECT 1 FROM users WHERE id=? AND role=?", (key, role)).fetchone():
        raise HTTPException(422, f"Select a {role} operator.")


def change_role(con, actor, user_id, role):
    if actor == user_id:
        raise HTTPException(403, "Administrators cannot change their own role.")
    old = record(con, "users", user_id)["role"]
    if role == old:
        return
    if (
        old == "admin"
        and con.execute("SELECT count(*) FROM users WHERE role='admin'").fetchone()[0] <= 1
    ):
        raise HTTPException(409, "Keep at least one administrator.")
    if (
        con.execute("SELECT 1 FROM vehicles WHERE operator_id=?", (user_id,)).fetchone()
        or con.execute("SELECT 1 FROM hospitals WHERE operator_id=?", (user_id,)).fetchone()
    ):
        raise HTTPException(409, "Reassign this operator's vehicles and hospitals first.")
    con.execute("UPDATE users SET role=? WHERE id=?", (role, user_id))
    con.execute("DELETE FROM sessions WHERE user_id=?", (user_id,))
    audit(con, actor, "user", user_id, "role_changed", {"previous": old, "role": role})


def session(con, request, response, user_id):
    token = secrets.token_urlsafe(32)
    config = request.app.state.settings
    timestamp = int(time.time())
    con.execute(
        "DELETE FROM sessions WHERE expires_at<=? OR digest=?", (timestamp, cookie_hash(request))
    )
    con.execute(
        "INSERT INTO sessions VALUES (?,?,?)",
        (token_hash(token), user_id, timestamp + SESSION_SECONDS),
    )
    response.set_cookie(
        config.cookie,
        token,
        httponly=True,
        samesite="strict",
        secure=config.production,
        max_age=SESSION_SECONDS,
    )
    return dict(con.execute("SELECT id,email,role FROM users WHERE id=?", (user_id,)).fetchone())


@router.post("/register", status_code=201, response_model=Account)
def register(body: Credentials, con: DB, request: Request, response: Response):
    with hash_slots:
        digest = hashes.hash(body.password)
    with transaction(con):
        try:
            user_id = con.execute(
                "INSERT INTO users(email,password_hash,created_at) VALUES(?,?,?)",
                (body.email, digest, now()),
            ).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Cannot register this address. Try signing in.") from None
        audit(con, user_id, "user", user_id, "registered")
        return session(con, request, response, user_id)


@router.post("/login", response_model=Account)
def login(body: Credentials, con: DB, request: Request, response: Response):
    row = con.execute("SELECT id,password_hash FROM users WHERE email=?", (body.email,)).fetchone()
    with hash_slots:
        try:
            hashes.verify(row["password_hash"] if row else dummy_hash, body.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Incorrect email address or password.") from None
    if not row:
        raise HTTPException(401, "Incorrect email address or password.")
    with transaction(con):
        audit(con, row["id"], "user", row["id"], "signed_in")
        return session(con, request, response, row["id"])


@router.get("/me", response_model=Account)
def me(user: User):
    return user


@router.post("/logout", response_model=dict[str, bool])
def logout(con: DB, user: User, request: Request, response: Response):
    settings = request.app.state.settings
    with transaction(con):
        con.execute("DELETE FROM sessions WHERE digest=?", (cookie_hash(request),))
        audit(con, user["id"], "user", user["id"], "signed_out")
    response.delete_cookie(
        settings.cookie, secure=settings.production, httponly=True, samesite="strict"
    )
    return {"ok": True}


@router.get("/users", response_model=list[Account])
def users(con: DB, user: User):
    require(user, "admin")
    return [dict(row) for row in con.execute("SELECT id,email,role FROM users ORDER BY id")]


@router.patch("/users/{key}", response_model=Account)
def set_role(key: int, body: RoleChange, con: DB, user: User):
    require(user, "admin")
    with transaction(con):
        change_role(con, user["id"], key, body.role)
        return dict(con.execute("SELECT id,email,role FROM users WHERE id=?", (key,)).fetchone())


@router.get("/audit", response_model=list[AuditEvent])
def events(con: DB, user: User):
    require(user, "admin")
    return history(con)
