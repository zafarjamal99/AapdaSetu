"""YOLOX Nano on the CPU. Do not persist image bytes or EXIF metadata."""

import io
from functools import lru_cache
from threading import BoundedSemaphore
from time import perf_counter

import numpy as np
import onnxruntime as ort
from fastapi import APIRouter, HTTPException, UploadFile
from PIL import Image, ImageOps
from pydantic import BaseModel

from scripts.fetch_model import read_model

from ..security import User

router = APIRouter()

SIZE = 416
LIMIT = 4 * 1024 * 1024
slots = BoundedSemaphore(1)
CLASSES = [
    "person",
    "bicycle",
    "car",
    "motorcycle",
    "airplane",
    "bus",
    "train",
    "truck",
    "boat",
    "traffic light",
    "fire hydrant",
    "stop sign",
    "parking meter",
    "bench",
    "bird",
    "cat",
    "dog",
    "horse",
    "sheep",
    "cow",
    "elephant",
    "bear",
    "zebra",
    "giraffe",
    "backpack",
    "umbrella",
    "handbag",
    "tie",
    "suitcase",
    "frisbee",
    "skis",
    "snowboard",
    "sports ball",
    "kite",
    "baseball bat",
    "baseball glove",
    "skateboard",
    "surfboard",
    "tennis racket",
    "bottle",
    "wine glass",
    "cup",
    "fork",
    "knife",
    "spoon",
    "bowl",
    "banana",
    "apple",
    "sandwich",
    "orange",
    "broccoli",
    "carrot",
    "hot dog",
    "pizza",
    "donut",
    "cake",
    "chair",
    "couch",
    "potted plant",
    "bed",
    "dining table",
    "toilet",
    "tv",
    "laptop",
    "mouse",
    "remote",
    "keyboard",
    "cell phone",
    "microwave",
    "oven",
    "toaster",
    "sink",
    "refrigerator",
    "book",
    "clock",
    "vase",
    "scissors",
    "teddy bear",
    "hair drier",
    "toothbrush",
]


class Detection(BaseModel):
    label: str
    confidence: float
    x: int
    y: int
    width: int
    height: int


class Analysis(BaseModel):
    model: str
    width: int
    height: int
    inference_ms: float
    detections: list[Detection]


@lru_cache(maxsize=1)
def load_model():
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    # Pass verified bytes, never an uploaded file or user-controlled model path.
    return ort.InferenceSession(read_model(), options, providers=["CPUExecutionProvider"])


def preprocess(data: bytes, mime: str | None):
    if len(data) > LIMIT:
        raise HTTPException(413, "Choose an image of 4 MiB or less.")
    try:
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG"]) as image:
            if mime != Image.MIME[image.format] or getattr(image, "is_animated", False):
                raise HTTPException(415, "Choose a single JPEG or PNG image.")
            if image.width * image.height > 16_000_000 or max(image.size) > 16384:
                raise HTTPException(413, "Image exceeds the 16 megapixel or dimension limit.")
            image.verify()
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG"]) as image:
            ImageOps.exif_transpose(image, in_place=True)
            w, h = image.size
            scale = SIZE / max(w, h)
            rw, rh = max(1, int(w * scale)), max(1, int(h * scale))
            small = image.convert("RGB").resize((rw, rh), Image.Resampling.BILINEAR)
    except HTTPException:
        raise
    except Exception:  # noqa: BLE001 - untrusted image codecs raise many format-specific errors
        # Decoder exceptions can include arbitrary image metadata.
        raise HTTPException(415, "The image is unreadable. Use a valid JPEG or PNG.") from None
    canvas = np.full((SIZE, SIZE, 3), 114, dtype=np.float32)
    canvas[:rh, :rw] = np.asarray(small)[:, :, ::-1]  # YOLOX uses unscaled BGR
    return canvas.transpose(2, 0, 1)[None], w, h, np.array([rw / w, rh / h])


@lru_cache(maxsize=1)
def anchors():
    levels = []
    for stride in (8, 16, 32):
        side = SIZE // stride
        y, x = np.indices((side, side))
        levels.append(np.column_stack((x.ravel(), y.ravel(), np.full(side**2, stride))))
    return np.vstack(levels)


def decode(output, width, height, scale):
    scores = output[:, 4:5] * output[:, 5:]
    labels = scores.argmax(axis=1)
    confidence = scores.max(axis=1)
    candidates = np.flatnonzero(confidence >= 0.35)
    order = candidates[np.argsort(-confidence[candidates])]
    grid = anchors()
    centers = (output[:, :2] + grid[:, :2]) * grid[:, 2:]
    halves = np.exp(output[:, 2:4]) * grid[:, 2:] / 2
    bounds = [width, height]
    lower = np.clip((centers - halves) / scale, 0, bounds)
    upper = np.clip((centers + halves) / scale, 0, bounds)
    areas = np.prod(upper - lower, axis=1)
    detections = []
    # Match the upstream demo's class-agnostic non-maximum suppression.
    while order.size and len(detections) < 100:
        best, order = order[0], order[1:]
        x, y = np.rint(lower[best]).astype(int)
        right, bottom = np.rint(upper[best]).astype(int)
        if not (right > x and bottom > y):
            continue
        detections.append(
            Detection(
                label=CLASSES[labels[best]],
                confidence=confidence[best],
                x=x,
                y=y,
                width=right - x,
                height=bottom - y,
            )
        )
        intersection = np.prod(
            np.maximum(
                0,
                np.minimum(upper[best], upper[order]) - np.maximum(lower[best], lower[order]),
            ),
            axis=1,
        )
        overlap = intersection / (areas[best] + areas[order] - intersection)
        order = order[overlap <= 0.45]
    return detections


@router.post("/vision")
def analyze(file: UploadFile, user: User) -> Analysis:
    """Run local object detection on a JPEG or PNG. This does not assess disaster damage."""
    if not slots.acquire(blocking=False):
        raise HTTPException(429, "Image analysis is busy. Retry shortly.")
    try:
        blob, w, h, scale = preprocess(file.file.read(LIMIT + 1), file.content_type)
        try:
            session = load_model()
            inputs = {session.get_inputs()[0].name: blob}
            start = perf_counter()
            output = session.run(None, inputs)[0][0]
            duration = (perf_counter() - start) * 1000
            boxes = decode(output, w, h, scale)
        except Exception:  # noqa: BLE001 - ORT errors include private native exception classes
            raise HTTPException(
                503,
                "Image analysis is unavailable. Check the server model installation.",
            ) from None
        return Analysis(
            model="YOLOX Nano 0.1.1rc0 · COCO · ONNX CPU",
            width=w,
            height=h,
            inference_ms=round(duration, 2),
            detections=boxes,
        )
    finally:
        slots.release()
