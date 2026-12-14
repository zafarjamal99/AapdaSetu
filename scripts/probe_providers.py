"""Opt-in end-to-end probe with anonymous coordinates and a local test image.

Run from the repository root with python -m scripts.probe_providers --image PATH.
No existing account, database or supplied operational data is used.
"""

import argparse
import json
import os
import secrets
import tempfile
from pathlib import Path
from time import perf_counter

from fastapi.testclient import TestClient


def probe(image: Path) -> dict:
    if os.environ.get("AAPDA_ENV", "development") != "development":
        raise SystemExit("Run this explicit test in a development environment only.")
    with tempfile.TemporaryDirectory() as scratch:
        os.environ["AAPDA_DB"] = str(Path(scratch) / "probe.sqlite")
        from backend.main import create_app

        app = create_app()
        with TestClient(
            app,
            base_url=app.state.settings.origin or "http://testserver",
            headers={"X-Aapda-Request": "1"},
        ) as client:
            client.post(
                "/api/register",
                json={"email": "probe@example.invalid", "password": secrets.token_urlsafe(24)},
            ).raise_for_status()
            timings = {}

            def request(name, method, url, **kwargs):
                start = perf_counter()
                response = client.request(method, url, **kwargs)
                timings[name] = round((perf_counter() - start) * 1000, 2)
                response.raise_for_status()
                return response.json()

            point = {"lat": 20.30, "lng": 85.82}
            weather = request("weather", "GET", "/api/weather", params=point)
            cached = request("weather_cached", "GET", "/api/weather", params=point)
            paths = request(
                "roads",
                "POST",
                "/api/routes",
                json={"start": point, "end": {"lat": 20.31, "lng": 85.84}},
            )
            content = image.read_bytes()
            mime = "image/png" if content.startswith(b"\x89PNG") else "image/jpeg"
            result = request(
                "image", "POST", "/api/vision", files={"file": ("sample", content, mime)}
            )
            return {
                "elapsed_ms": timings,
                "weather_timestamp": weather["observed_at"],
                "stale": weather["stale"],
                "weather_cache_hit": cached["fetched_at"] == weather["fetched_at"],
                "discharge_days": len(weather["flood"]["daily"]) if weather["flood"] else 0,
                "routes": [[route["distance_m"], route["duration_s"]] for route in paths["routes"]],
                "vision": result,
            }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image", type=Path, required=True)
    result = probe(parser.parse_args().image)
    print(json.dumps(result, indent=2))
    if result["stale"] or not result["weather_cache_hit"] or not result["discharge_days"]:
        raise SystemExit("Weather coverage or cache verification incomplete.")
