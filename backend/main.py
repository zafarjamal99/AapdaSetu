"""One origin for the AapdaSetu API, documentation and compiled client."""

import logging
import mimetypes
import os
import sqlite3
from contextlib import asynccontextmanager
from html import escape
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .app import incidents, intelligence, resources, security
from .app.config import ROOT, Config
from .app.db import MIGRATIONS, migrate
from .app.http import RequestGuard

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("application/manifest+json", ".webmanifest")
logger = logging.getLogger("aapda.requests")
logger.setLevel(logging.INFO)
if not logger.handlers:
    logger.addHandler(logging.StreamHandler())
    logger.propagate = False


@asynccontextmanager
async def lifespan(app):
    os.umask(0o077)
    migrate(app.state.settings.db)
    yield


def create_app():
    settings = Config.read()
    app = FastAPI(
        title="AapdaSetu", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None
    )
    app.state.settings = settings
    hosts = (
        [urlsplit(settings.origin).hostname]
        if settings.origin
        else ["localhost", "127.0.0.1", "[::1]", "testserver"]
    )
    app.add_middleware(RequestGuard)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts, www_redirect=False)

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, exc: RequestValidationError):
        issue = exc.errors()[0]
        # Never echo submitted values, passwords or arbitrary client-supplied keys.
        field = issue["loc"][-1] if issue["loc"] else None
        if issue["type"] in {"extra_forbidden", "json_invalid"} or not isinstance(field, str):
            detail = "Invalid request. Check the submitted fields."
        else:
            detail = f"{field}: {issue['msg']}"
        return JSONResponse({"detail": detail}, 422)

    @app.exception_handler(sqlite3.Error)
    async def unavailable(request: Request, exc: sqlite3.Error):
        logger.error('{"error":"database_unavailable"}')
        return JSONResponse({"detail": "Database unavailable. Retry shortly."}, 503)

    @app.exception_handler(OverflowError)
    async def overflow(request: Request, exc: OverflowError):
        return JSONResponse({"detail": "Numeric value outside permitted range."}, 422)

    @app.get("/api/health", tags=["System"])
    def health(con: security.DB):
        version = con.execute("PRAGMA user_version").fetchone()[0]
        con.execute("SELECT id FROM users LIMIT 1").fetchone()
        if version != len(MIGRATIONS):
            raise HTTPException(503, "Schema version mismatch.")
        return {"status": "ok", "database": "ok", "schema": version}

    @app.get("/docs", include_in_schema=False, response_class=HTMLResponse)
    def docs():
        routes = "".join(
            f"<tr><td>{method.upper()}</td><td><code>{escape(path)}</code></td>"
            f"<td>{escape(operation['summary'])}</td></tr>"
            for path, ops in app.openapi()["paths"].items()
            for method, operation in ops.items()
        )
        return (
            "<!doctype html><html lang=en><meta charset=utf-8>"
            "<meta name=viewport content='width=device-width, initial-scale=1'>"
            "<title>AapdaSetu API</title><style>body{font:16px/1.5 system-ui;"
            "max-width:58rem;margin:auto;padding:1rem;color:#14263a}td,th{"
            "padding:.5rem;text-align:left;border-bottom:1px solid #ccc}"
            "table{width:100%;overflow-wrap:anywhere}</style><h1>AapdaSetu API</h1>"
            "<p><a href='/openapi.json'>OpenAPI schema and request models</a></p>"
            "<p>Use the session cookie and send <code>X-Aapda-Request: 1</code> on mutations. "
            "Bind offline submissions to the signed-in account with <code>X-Account-Id</code>.</p>"
            "<table><tr><th>Method</th><th>Path</th><th>Action</th></tr>"
            + routes
            + "</table></html>"
        )

    app.include_router(security.router, tags=["Accounts"])
    app.include_router(resources.router, tags=["Resources"])
    app.include_router(incidents.router, tags=["Incidents"])
    app.include_router(intelligence.router)
    if (ROOT / "dist" / "index.html").is_file():
        app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="web")
    elif settings.production:
        raise RuntimeError("Build the frontend before production startup.")
    return app


app = create_app()
