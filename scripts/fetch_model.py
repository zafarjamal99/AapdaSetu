"""Install the pinned YOLOX Nano weights. Does not execute provider code."""

from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile

import httpx

MODEL = Path(__file__).resolve().parents[1] / "models" / "yolox.onnx"
URL = "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx"
DIGEST = "c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d"
SIZE = 3_659_407


def verified(data: bytes) -> bytes:
    if len(data) != SIZE or sha256(data).hexdigest() != DIGEST:
        raise ValueError("Unexpected YOLOX model size or hash.")
    return data


def read_model() -> bytes:
    with MODEL.open("rb") as model:
        return verified(model.read(SIZE + 1))


def download() -> bytes:
    with httpx.stream("GET", URL, follow_redirects=True, timeout=40) as response:
        response.raise_for_status()
        buf = bytearray()
        for chunk in response.iter_bytes(65536):
            buf.extend(chunk)
            if len(buf) > SIZE:
                raise ValueError("Oversized YOLOX download.")
        return verified(bytes(buf))


def install() -> None:
    try:
        read_model()
    except (FileNotFoundError, ValueError):
        data = download()
        MODEL.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(dir=MODEL.parent, delete=False) as fp:
            path = Path(fp.name)
            fp.write(data)
        try:
            path.chmod(0o644)
            path.replace(MODEL)
        finally:
            path.unlink(missing_ok=True)
    print(f"YOLOX Nano verified at {MODEL} (sha256 {DIGEST})")


if __name__ == "__main__":
    install()
