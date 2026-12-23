"""Bounded JPEG/PNG decoding and metadata-free attachment encoding."""

import os
from struct import unpack_from
from zlib import crc32

import numpy as np
from fastapi import HTTPException

# OpenCV reads these limits during import, before allocating decoded pixels.
MAX_SIDE = 16384
MAX_PIXELS = 16_000_000
os.environ["OPENCV_IO_MAX_IMAGE_WIDTH"] = str(MAX_SIDE)
os.environ["OPENCV_IO_MAX_IMAGE_HEIGHT"] = str(MAX_SIDE)
os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"] = str(MAX_PIXELS)


def _load_codec():
    # Import only after configuring the native decoder above.
    import cv2

    cv2.setNumThreads(1)
    return cv2


cv2 = _load_codec()
PNG = b"\x89PNG\r\n\x1a\n"


def single_png(raw: bytes) -> bool:
    """Reject animated PNGs, truncated chunks and corrupt metadata before decode."""
    if not raw.startswith(PNG) or raw[12:16] != b"IHDR":
        return False
    view = memoryview(raw)
    pos = len(PNG)
    while pos + 12 <= len(raw):
        length = unpack_from(">I", raw, pos)[0]
        kind = raw[pos + 4 : pos + 8]
        end = pos + 8 + length
        if end + 4 > len(raw) or kind in (b"acTL", b"fcTL", b"fdAT"):
            return False
        if crc32(view[pos + 4 : end]) != unpack_from(">I", raw, end)[0]:
            return False
        pos = end + 4
        if kind == b"IEND":
            return length == 0 and pos == len(raw)
    return False


def validated_image(raw: bytes, mime: str | None) -> np.ndarray:
    """Return oriented BGR pixels only. Never pass other formats to the decoder."""
    if not (
        (mime == "image/jpeg" and raw.startswith(b"\xff\xd8\xff") and raw.endswith(b"\xff\xd9"))
        or (mime == "image/png" and single_png(raw))
    ):
        raise HTTPException(415, "Choose a single JPEG or PNG image.")
    try:
        image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    except cv2.error as exc:
        if exc.func == "validateInputImageSize":
            raise HTTPException(413, "Image exceeds the decode limit.") from None
        raise HTTPException(415, "The image is unreadable.") from None
    if image is None:
        raise HTTPException(415, "The image is unreadable.")
    h, w = image.shape[:2]
    if w * h > MAX_PIXELS or max(w, h) > MAX_SIDE:
        raise HTTPException(413, "Image exceeds 16 megapixels or 16384 pixels on one side.")
    return image


def attachment_jpeg(image: np.ndarray) -> bytes:
    h, w = image.shape[:2]
    if max(w, h) > 2560:
        scale = 2560 / max(w, h)
        size = (max(1, round(w * scale)), max(1, round(h * scale)))
        image = cv2.resize(image, size, interpolation=cv2.INTER_AREA)
    ok, encoded = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 88])
    if not ok:
        raise HTTPException(503, "Image encoding unavailable.")
    return encoded.tobytes()
