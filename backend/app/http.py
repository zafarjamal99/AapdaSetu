"""Single-worker request boundaries. No cross-origin API or cross-site session writes."""

import json
import logging
from collections import OrderedDict, deque
from contextlib import suppress
from ipaddress import ip_address
from time import perf_counter
from urllib.parse import urlsplit

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.datastructures import MutableHeaders

logger = logging.getLogger("aapda.requests")
BODY_LIMIT = 6 * 1024 * 1024
POLICY = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' blob: data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org; "
    "object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; "
    "worker-src 'self' blob:; connect-src 'self'"
)


def check_origin(request):
    origin = request.headers.get("origin")
    # No Origin is expected for non-browser API clients. Cross-site HTML forms
    # cannot add our required header and preflight requests never receive CORS.
    config = request.app.state.settings
    if request.headers.get("sec-fetch-site") == "cross-site":
        return False
    host = request.headers.get("host", "")
    if config.origin:
        if host.lower() != urlsplit(config.origin).netloc.lower():
            return False
        return origin is None or origin == config.origin
    return origin is None or origin == f"{request.scope['scheme']}://{host}"


class RequestGuard:
    def __init__(self, app):
        self.app = app
        self.buckets = OrderedDict()

    def limited(self, request, start):
        path = request.scope["path"].rstrip("/")
        category, quota = "read", 300
        if path in {"/api/register", "/api/login"}:
            category, quota = "auth", 20
        elif request.method not in {"GET", "HEAD", "OPTIONS"}:
            category, quota = "write", 90
        peer = request.client.host if request.client else "local"
        proxy = request.app.state.settings.trusted_proxy
        if proxy and peer == proxy:
            # Only the configured direct peer may set this single, overwritten header.
            addresses = request.headers.getlist("x-aapda-client-ip")
            if len(addresses) == 1 and "%" not in addresses[0]:
                # Malformed inputs keep the shared peer budget.
                with suppress(ValueError):
                    peer = str(ip_address(addresses[0]))
        key = (peer, category)
        bucket = self.buckets.pop(key, deque())
        while bucket and bucket[0] <= start - 60:
            bucket.popleft()
        self.buckets[key] = bucket
        if len(self.buckets) > 10000:
            self.buckets.popitem(last=False)
        if len(bucket) >= quota:
            return True
        bucket.append(start)
        return False

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request = Request(scope)
        config = request.app.state.settings
        start = perf_counter()
        path = scope["path"]
        api = path.startswith("/api/")
        read_size = 0

        async def bounded_receive():
            nonlocal read_size
            message = await receive()
            read_size += len(message.get("body", b""))
            if read_size > BODY_LIMIT:
                raise HTTPException(413, "Request exceeds 6 MiB.")
            return message

        async def guarded_send(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
                headers["Permissions-Policy"] = "geolocation=(self), camera=(), microphone=()"
                headers["Content-Security-Policy"] = POLICY
                if config.production:
                    headers["Strict-Transport-Security"] = "max-age=31536000"
                if api:
                    headers["Cache-Control"] = "no-store"
                    logger.info(
                        json.dumps(
                            {
                                "route": getattr(scope.get("route"), "path", "unmatched"),
                                "method": scope["method"],
                                "status": message["status"],
                                "elapsed_ms": round((perf_counter() - start) * 1000, 2),
                            }
                        )
                    )
                elif path in {"/", "/index.html", "/sw.js"}:
                    headers["Cache-Control"] = "no-cache"
            await send(message)

        def reject(code, detail, headers=None):
            return JSONResponse({"detail": detail}, code, headers=headers)(
                scope, receive, guarded_send
            )

        if api:
            if self.limited(request, start):
                return await reject(
                    429, "Too many requests. Try again in a minute.", {"Retry-After": "60"}
                )
            if request.method not in {"GET", "HEAD", "OPTIONS"} and (
                request.headers.get("X-Aapda-Request") != "1" or not check_origin(request)
            ):
                return await reject(403, "Missing request header or invalid origin.")
            try:
                size = int(request.headers.get("content-length", "0"))
            except ValueError:
                return await reject(400, "Invalid content length.")
            if size < 0 or size > BODY_LIMIT:
                return await reject(413, "Request exceeds 6 MiB.")
        await self.app(scope, bounded_receive, guarded_send)
