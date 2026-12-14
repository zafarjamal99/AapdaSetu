"""Bounded outbound GETs to operator-configured providers. No caller-supplied URLs."""

import json
import os
import time
from collections import deque
from threading import BoundedSemaphore, Lock
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

DEFAULTS = {
    "WEATHER": "https://api.open-meteo.com",
    "FLOOD": "https://flood-api.open-meteo.com",
    "OSRM": "https://router.project-osrm.org",
}
HEADERS = {
    "User-Agent": "AapdaSetu/1.0 (https://github.com/zafarjamal99/AapdaSetu)",
    "Accept": "application/json",
    "Accept-Encoding": "identity",
}
slots = BoundedSemaphore(6)
quota_lock = Lock()
weather_calls = deque()
route_calls = deque()


def endpoint(name: str) -> str:
    """Do not send production data to a demo service by default."""
    public_default = "" if os.getenv("AAPDA_ENV") == "production" else DEFAULTS[name]
    value = os.getenv(f"AAPDA_{name}_URL", public_default).rstrip("/")
    try:
        url = urlsplit(value)
        if (
            url.scheme != "https"
            or not url.hostname
            or url.port == 0
            or url.username is not None
            or url.query
            or url.fragment
            or any(c.isspace() for c in value)
            or "\\" in value
        ):
            raise ValueError
    except ValueError:
        raise HTTPException(503, f"{name.title()} provider is not configured.") from None
    return value


def reserve(name: str, base: str):
    # Counts requests across users, including retries. Intended for one worker.
    if urlsplit(base).hostname != urlsplit(DEFAULTS[name]).hostname:
        return
    route = name == "OSRM"
    calls = route_calls if route else weather_calls
    windows = [(1, 1)] if route else [(60, 500), (3600, 4500), (86400, 9000)]
    with quota_lock:
        now = time.monotonic()
        while calls and calls[0] <= now - windows[-1][0]:
            calls.popleft()
        if any(len(calls) >= limit and calls[-limit] > now - period for period, limit in windows):
            raise HTTPException(429, "Provider request limit reached. Retry later.")
        calls.append(now)


def get_json(name: str, base: str, path: str, params: dict) -> dict:
    if not slots.acquire(blocking=False):
        raise HTTPException(503, "Data providers are busy. Retry shortly.")
    try:
        attempts = 2
        for attempt in range(attempts):
            reserve(name, base)
            try:
                return read_response(base + path, params)
            except (httpx.TransportError, TimeoutError):
                if attempt + 1 < attempts:
                    time.sleep(1.1 if name == "OSRM" else 0.25)
            except (httpx.HTTPError, TypeError, ValueError, RecursionError):
                break
        raise HTTPException(502, f"{name.title()} data is unavailable. Retry later.")
    finally:
        slots.release()


def read_response(url: str, params: dict):
    start = time.monotonic()
    with httpx.stream(
        "GET", url, params=params, headers=HEADERS, timeout=5.0, trust_env=False
    ) as res:
        if res.status_code == 429:
            raise HTTPException(503, "Provider rate limit reached. Retry later.")
        if res.status_code in (502, 503, 504):
            raise httpx.TransportError("Temporary provider failure")
        if res.status_code not in (200, 400):
            res.raise_for_status()
        if res.headers.get("content-encoding", "identity") != "identity":
            raise ValueError("Unexpected compressed response")
        body = bytearray()
        for chunk in res.iter_raw():
            body.extend(chunk)
            if len(body) > 2_000_000:
                raise ValueError("Large provider response")
            if time.monotonic() - start > 8:
                raise TimeoutError
        data = json.loads(body)
        if not isinstance(data, dict):
            raise TypeError("Unexpected provider response")
        if res.status_code == 400 and data.get("code") in ("NoRoute", "NoSegment"):
            raise HTTPException(
                422, "No connecting road found. Select points nearer a mapped road."
            )
        res.raise_for_status()
        return data
