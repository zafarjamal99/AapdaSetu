"""Snapshot the active SQLite database or restore to a NEW private path."""

import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path

from backend.app.config import Config, is_public_path


def snapshot(source: Path, destination: Path):
    source, destination = source.resolve(), destination.resolve()
    if not source.is_file() or is_public_path(destination):
        raise ValueError(
            "Choose an existing source and a private destination outside dist and public"
        )
    destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(destination, os.O_CREAT | os.O_WRONLY | os.O_EXCL, 0o600)
    os.close(fd)
    try:
        with (
            closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as src,
            closing(sqlite3.connect(destination)) as dst,
        ):
            src.backup(dst)
            if dst.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Database failed integrity check")
            if dst.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Database failed foreign key check")
            if not dst.execute("PRAGMA user_version").fetchone()[0]:
                raise ValueError("Unversioned database")
            # A recovered database must not reinstate previously logged-out sessions.
            dst.execute("DELETE FROM sessions")
            dst.commit()
    except BaseException:
        destination.unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--source", type=Path, default=Config.read().db)
    args = parser.parse_args()
    snapshot(args.source, args.destination)
    print("Verified snapshot created without sessions.")


if __name__ == "__main__":
    main()
