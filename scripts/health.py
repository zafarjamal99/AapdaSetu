"""Container liveness and database probe without outside network access."""

import os
from urllib.parse import urlsplit

import httpx


def main():
    host = urlsplit(os.getenv("AAPDA_ORIGIN", "")).netloc or "127.0.0.1:8000"
    result = httpx.get(
        "http://127.0.0.1:8000/api/health",
        headers={"Host": host},
        timeout=3,
        trust_env=False,
    )
    result.raise_for_status()
    if result.json().get("database") != "ok":
        raise SystemExit("Database not ready")


if __name__ == "__main__":
    main()
