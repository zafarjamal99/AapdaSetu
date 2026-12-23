"""Confirm a specific public-smoke receipt using a read-only SQLite connection."""

import json
import os
import re
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from time import perf_counter

receipt = int(sys.argv[1])
marker = sys.argv[2]
if receipt <= 0 or not re.fullmatch(r"[0-9a-f]{20}", marker):
    raise SystemExit("Invalid synthetic receipt or QA marker.")

uri = Path(os.environ["AAPDA_DB"]).resolve().as_uri() + "?mode=ro"
started = perf_counter()
with closing(sqlite3.connect(uri, uri=True, timeout=5)) as connection:
    connection.execute("PRAGMA query_only=ON")
    match = connection.execute(
        """
        SELECT 1 FROM incidents AS i JOIN users AS u ON u.id = i.reporter_id
        WHERE i.id = ? AND i.title = ? AND u.email = ? AND i.sos = 0
        """,
        (
            receipt,
            f"SYNTHETIC QA — no response required — {marker}",
            f"azure-qa-{marker}@example.invalid",
        ),
    ).fetchone()
elapsed_ms = (perf_counter() - started) * 1000
print(json.dumps({"receipt_id": receipt, "matched": bool(match), "db_check_ms": round(elapsed_ms, 2)}))
if not match:
    raise SystemExit(1)
