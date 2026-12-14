"""SQLite connections, migrations and atomic operations."""

import json
import sqlite3
import time
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi import HTTPException, Request

MIGRATIONS = sorted((Path(__file__).resolve().parents[1] / "migrations").glob("[0-9]*.sql"))
if not MIGRATIONS:
    raise RuntimeError("Database migrations are missing")


def now():
    return datetime.now(UTC).isoformat(timespec="microseconds")


class Connection(sqlite3.Connection):
    identity: tuple[str, int, str] | None = None


def connect(path: Path) -> Connection:
    con = sqlite3.connect(
        path, timeout=5, isolation_level=None, check_same_thread=False, factory=Connection
    )
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA secure_delete=ON")
    return con


def migrate(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with closing(connect(path)) as con:
        con.execute("PRAGMA journal_mode=WAL")
        with transaction(con):
            applied = con.execute("PRAGMA user_version").fetchone()[0]
            if applied > len(MIGRATIONS):
                raise RuntimeError("Database schema is newer than this server")
            for version, file in enumerate(MIGRATIONS, 1):
                if not file.name.startswith(f"{version:03}_"):
                    raise RuntimeError("Invalid migration numbering")
                if version <= applied:
                    continue
                # executescript can implicitly commit. Preserve the lock through all versions.
                statement = ""
                for line in file.read_text(encoding="utf-8").splitlines(True):
                    statement += line
                    if sqlite3.complete_statement(statement):
                        con.execute(statement)
                        statement = ""
                if statement.strip():
                    raise RuntimeError(f"Incomplete migration in {file.name}")
                con.execute(f"PRAGMA user_version={version}")


def db(request: Request):
    with closing(connect(request.app.state.settings.db)) as con:
        yield con


@contextmanager
def transaction(con: Connection):
    """Serialize validation and writes. Reject sessions revoked while a request waited."""
    con.execute("BEGIN IMMEDIATE")
    try:
        if (
            con.identity is not None
            and not con.execute(
                "SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id "
                "WHERE s.digest=? AND u.id=? AND u.role=? AND s.expires_at>?",
                (*con.identity, int(time.time())),
            ).fetchone()
        ):
            raise HTTPException(401, "Session expired. Sign in again.")
        yield
        con.commit()
    except BaseException:
        con.rollback()
        raise


def audit(con, actor_id, entity, entity_id, action, changes=None):
    if not con.in_transaction:
        raise RuntimeError("An audit event must be part of the write transaction")
    con.execute(
        "INSERT INTO audit_log(actor_id,entity,entity_id,action,changes,created_at) VALUES (?,?,?,?,?,?)",
        (actor_id, entity, entity_id, action, json.dumps(changes or {}, allow_nan=False), now()),
    )


def history(con, entity=None, entity_id=None):
    sql = "SELECT * FROM audit_log"
    params = ()
    if entity:
        sql += " WHERE entity=? AND entity_id=?"
        params = (entity, entity_id)
    sql += " ORDER BY id DESC"
    if not entity:
        sql += " LIMIT 200"
    return [{**row, "changes": json.loads(row["changes"])} for row in con.execute(sql, params)]


def record(con, table, key):
    if table not in {"users", "vehicles", "hospitals", "incidents"}:
        raise ValueError("Unknown resource")
    row = con.execute(f"SELECT * FROM {table} WHERE id=?", (key,)).fetchone()
    if row is None:
        raise HTTPException(404, "Record not found.")
    return dict(row)


def check_version(row, expected):
    """Compare the original edit timestamp inside the write transaction."""
    if expected is not None and row["updated_at"] != expected:
        raise HTTPException(
            409,
            "This record changed while you were editing. Refresh and review the latest details.",
        )


def update(con, table, key, values):
    """Column names must come from a typed schema with extra fields forbidden."""
    if table not in {"vehicles", "hospitals", "incidents"} or not all(
        k.isidentifier() for k in values
    ):
        raise ValueError("Invalid update")
    if not con.in_transaction:
        raise RuntimeError("Record updates require a transaction")
    previous = con.execute(f"SELECT updated_at FROM {table} WHERE id=?", (key,)).fetchone()[0]
    stamp = values.get("updated_at") or now()
    if stamp <= previous:
        # Multiple commits can share one OS clock tick, especially on Windows.
        stamp = (datetime.fromisoformat(previous) + timedelta(microseconds=1)).isoformat(
            timespec="microseconds"
        )
    values = {**values, "updated_at": stamp}
    assignments = ", ".join(f"{k}=?" for k in values)
    con.execute(f"UPDATE {table} SET {assignments} WHERE id=?", (*values.values(), key))
