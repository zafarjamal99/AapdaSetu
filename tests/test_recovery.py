import sqlite3
from contextlib import closing

import pytest

from backend.app.config import ROOT, Config
from backend.app.db import migrate
from scripts.backup import snapshot


def test_hot_backup_and_recovery(tmp_path):
    live = tmp_path / "live.db"
    archive = tmp_path / "archive.db"
    recovered = tmp_path / "recovered.db"
    migrate(live)
    with closing(sqlite3.connect(live)) as connection:
        connection.execute(
            "INSERT INTO users(email,password_hash,created_at) VALUES(?,?,?)",
            ("fixture@example.org", "fixture", "2026-01-01"),
        )
        connection.execute("INSERT INTO sessions VALUES ('fixture', 1, 2000000000)")
        connection.commit()
        snapshot(live, archive)
        assert connection.execute("SELECT count(*) FROM sessions").fetchone()[0] == 1
    with pytest.raises(FileExistsError):
        snapshot(live, archive)
    snapshot(archive, recovered)
    migrate(recovered)
    with closing(sqlite3.connect(recovered)) as db:
        assert db.execute("SELECT email FROM users").fetchone()[0] == "fixture@example.org"
        assert db.execute("SELECT count(*) FROM sessions").fetchone()[0] == 0


def test_missing_database_does_not_create_empty_snapshot(tmp_path):
    with pytest.raises(ValueError):
        snapshot(tmp_path / "missing", tmp_path / "copy")
    assert not (tmp_path / "copy").exists()


@pytest.mark.parametrize("folder", ["public", "dist"])
def test_public_storage_refused(tmp_path, monkeypatch, folder):
    path = ROOT / folder / "private.db"
    live = tmp_path / "private.db"
    migrate(live)
    monkeypatch.setenv("AAPDA_DB", str(path))
    with pytest.raises(ValueError):
        Config.read()
    with pytest.raises(ValueError):
        snapshot(live, path)
