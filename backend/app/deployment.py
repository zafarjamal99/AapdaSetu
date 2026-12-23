"""Local deployment checks. No network calls, schema changes or account creation."""

import os
import sqlite3
from contextlib import closing

from fastapi import HTTPException

from .config import ROOT, Config
from .db import MIGRATIONS
from .intelligence import provider, vision


def check_deployment(settings: Config, require_providers: bool = False) -> dict[str, str]:
    if not settings.production:
        raise ValueError("Deployment checks require AAPDA_ENV=production")
    results = {}
    shell = ROOT / "dist"
    results["frontend"] = (
        "ok" if all((shell / f).is_file() for f in ("index.html", "sw.js")) else "missing"
    )
    try:
        # Never create a fresh database when checking a potentially missing mount.
        with closing(sqlite3.connect(settings.db.as_uri() + "?mode=rw", uri=True)) as con:
            con.execute("BEGIN IMMEDIATE")
            version = con.execute("PRAGMA user_version").fetchone()[0]
            for table in (
                "users",
                "sessions",
                "incidents",
                "images",
                "audit_log",
                "vehicles",
                "hospitals",
                "hazards",
            ):
                con.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone()
            con.rollback()
            results["database"] = "ok" if version == len(MIGRATIONS) else "schema mismatch"
    except sqlite3.Error:
        results["database"] = "unavailable or busy"
    try:
        vision.load_model()
        results["vision"] = "ok"
    except Exception:  # Native runtime errors can include filesystem details.
        results["vision"] = "unavailable"
    for name in provider.DEFAULTS:
        try:
            provider.endpoint(name)
            results[name] = "configured"
        except HTTPException:
            if os.getenv(f"AAPDA_{name}_URL"):
                results[name] = "invalid"
            else:
                results[name] = "required but unavailable" if require_providers else "disabled"
    return results
