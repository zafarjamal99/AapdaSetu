"""Shared fixtures for authenticated operational tests."""

from struct import pack
from uuid import uuid4
from zlib import crc32

import numpy as np

from backend.app.images import cv2


def png_chunk(kind, data):
    return pack(">I", len(data)) + kind + data + pack(">I", crc32(kind + data))


def image_bytes(fmt="PNG", size=(64, 64), orientation=1):
    pixels = np.full((size[1], size[0], 3), 255, dtype=np.uint8)
    ok, encoded = cv2.imencode(".jpg" if fmt == "JPEG" else ".png", pixels)
    assert ok
    raw = encoded.tobytes()
    # TIFF IFD with one SHORT orientation entry.
    exif = b"II*\0" + pack("<IHHHIH", 8, 1, 274, 3, 1, orientation) + bytes(6)
    if fmt == "JPEG":
        app1 = b"Exif\0\0" + exif
        return raw[:2] + b"\xff\xe1" + pack(">H", len(app1) + 2) + app1 + raw[2:]
    return raw[:33] + png_chunk(b"eXIf", exif) + png_chunk(b"tEXt", b"Note\0private") + raw[33:]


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
