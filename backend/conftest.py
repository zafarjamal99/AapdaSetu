"""Isolated API fixtures using SQLite files and per-account cookies."""

from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from backend.app.db import connect, transaction
from backend.app.security import change_role
from backend.main import create_app
from backend.testing import HEADERS, credentials, expect


@pytest.fixture()
def server(tmp_path, monkeypatch):
    monkeypatch.setenv("AAPDA_DB", str(tmp_path / "test.sqlite3"))
    monkeypatch.setenv("AAPDA_ENV", "development")
    monkeypatch.delenv("AAPDA_ORIGIN", raising=False)
    app = create_app()
    with TestClient(app, headers=HEADERS) as client:
        yield client


@pytest.fixture()
def conn(server):
    with closing(connect(server.app.state.settings.db)) as con:
        yield con


@pytest.fixture()
def actor(server, conn):
    def create(name, role="citizen"):
        client = TestClient(server.app, headers=HEADERS)
        body = credentials(name)
        data = expect(client.post("/api/register", json=body), 201)
        if role != "citizen":
            with transaction(conn):
                change_role(conn, None, data["id"], role)
            expect(client.post("/api/login", json=body))
        return client

    return create
