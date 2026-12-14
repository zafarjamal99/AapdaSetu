"""Shared fixtures for authenticated operational tests."""

from uuid import uuid4

HEADERS = {"X-Aapda-Request": "1"}
POSITION = {"lat": 20.2961, "lng": 85.8245}
HOSPITAL = {
    **POSITION,
    "name": "Test care",
    "total_beds": 12,
    "available_beds": 10,
    "resources": "Oxygen",
}
VEHICLE = {"name": "Test vehicle", "capacity": 8}
PASSWORD = "A test password with spaces"


def report(**fields):
    return {
        "client_id": str(uuid4()),
        "title": "Test incident",
        "severity": "high",
        **POSITION,
        **fields,
    }


def expect(response, status=200):
    assert response.status_code == status, response.text[:500]
    return response.json()


def credentials(name):
    return {"email": f"{name}@example.org", "password": PASSWORD}
