import sqlite3
import sys

import pytest

from backend import manage
from backend.app import deployment
from backend.app.db import migrate


@pytest.fixture
def production(tmp_path, monkeypatch):
    db = tmp_path / "records.sqlite3"
    monkeypatch.setenv("AAPDA_DB", str(db))
    monkeypatch.setenv("AAPDA_ENV", "production")
    monkeypatch.setenv("AAPDA_ORIGIN", "https://demo.example.invalid")
    for name in deployment.provider.DEFAULTS:
        monkeypatch.delenv(f"AAPDA_{name}_URL", raising=False)
    monkeypatch.setattr(deployment, "ROOT", tmp_path)
    shell = tmp_path / "dist"
    shell.mkdir()
    for filename in ("index.html", "sw.js"):
        (shell / filename).touch()
    monkeypatch.setattr(deployment.vision, "load_model", lambda: object())
    monkeypatch.setattr(sys, "argv", ["manage", "check-deployment"])
    return db


def test_check_never_creates_or_upgrades_database(production, capsys):
    with pytest.raises(SystemExit) as failure:
        manage.main()
    assert failure.value.code == 1
    assert not production.exists()
    assert "database: unavailable" in capsys.readouterr().out
    migrate(production)
    con = sqlite3.connect(production)
    try:
        con.execute("PRAGMA user_version=2")
        with pytest.raises(SystemExit):
            manage.main()
        assert con.execute("PRAGMA user_version").fetchone()[0] == 2
        assert "schema mismatch" in capsys.readouterr().out
    finally:
        con.close()


def test_provider_modes(production, monkeypatch, capsys):
    migrate(production)
    manage.main()
    assert "WEATHER: disabled" in capsys.readouterr().out
    monkeypatch.setenv("AAPDA_WEATHER_URL", "http://provider.example.invalid")
    with pytest.raises(SystemExit):
        manage.main()
    assert "WEATHER: invalid" in capsys.readouterr().out
    monkeypatch.setattr(sys, "argv", [*sys.argv, "--require-providers"])
    with pytest.raises(SystemExit):
        manage.main()
    for name in deployment.provider.DEFAULTS:
        monkeypatch.setenv(f"AAPDA_{name}_URL", "https://provider.example.invalid")
    manage.main()
    assert "OSRM: configured" in capsys.readouterr().out


def test_unavailable_shell_and_model(production, monkeypatch, capsys):
    migrate(production)
    (production.parent / "dist" / "sw.js").unlink()

    def unavailable():
        raise RuntimeError("private details")

    monkeypatch.setattr(deployment.vision, "load_model", unavailable)
    with pytest.raises(SystemExit):
        manage.main()
    output = capsys.readouterr().out
    assert "frontend: missing" in output and "vision: unavailable" in output
    assert "private details" not in output
