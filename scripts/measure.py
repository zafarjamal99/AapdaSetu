"""Opt-in local benchmark against a temporary database. No external requests."""

import logging
import os
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter
from uuid import uuid4

from fastapi.testclient import TestClient


def main():
    with TemporaryDirectory() as directory:
        os.environ.update(
            AAPDA_DB=str(Path(directory) / "measurement.db"),
            AAPDA_ENV="development",
            AAPDA_ORIGIN="",
        )
        from backend.main import create_app

        logging.getLogger("aapda.requests").disabled = True
        with TestClient(create_app(), headers={"X-Aapda-Request": "1"}) as client:
            client.post(
                "/api/register", json={"email": "test@example.org", "password": str(uuid4())}
            ).raise_for_status()
            for i in range(50):
                client.post(
                    "/api/incidents",
                    json={
                        "title": f"Fixture {i}",
                        "lat": 20.31,
                        "lng": 85.81,
                        "severity": "medium",
                        "client_id": str(uuid4()),
                    },
                ).raise_for_status()
            for endpoint in ("health", "incidents"):
                path = "/api/" + endpoint
                client.get(path).raise_for_status()
                measurements = []
                for _ in range(100):
                    start = perf_counter()
                    response = client.get(path)
                    response.raise_for_status()
                    measurements.append((perf_counter() - start) * 1000)
                print(
                    f"{path} n=100 median={median(measurements):.2f} ms "
                    f"p95={sorted(measurements)[94]:.2f} ms size={len(response.content)} bytes"
                )


if __name__ == "__main__":
    main()
