"""Common decode boundary. Callers cap request bytes and concurrent decodes."""

from io import BytesIO

from fastapi import HTTPException
from PIL import Image, ImageOps


def validated_image(raw: bytes, mime: str | None) -> Image.Image:
    """Decode a single JPEG/PNG into a standalone, oriented RGB image."""
    try:
        with Image.open(BytesIO(raw), formats=("JPEG", "PNG")) as image:
            if mime != Image.MIME[image.format] or getattr(image, "is_animated", False):
                raise HTTPException(415, "Choose a single JPEG or PNG image.")
            if image.width * image.height > 16_000_000 or max(image.size) > 16384:
                raise HTTPException(413, "Image exceeds 16 megapixels or 16384 pixels on one side.")
            image.verify()
        with Image.open(BytesIO(raw), formats=("JPEG", "PNG")) as image:
            ImageOps.exif_transpose(image, in_place=True)
            rgb = image.convert("RGB")
            # The normalized pixels are sufficient. Do not propagate GPS or other metadata.
            rgb.info.clear()
            return rgb
    except HTTPException:
        raise
    except Image.DecompressionBombError:
        raise HTTPException(413, "Image dimensions exceed the decode limit.") from None
    except Exception:
        # Decoder errors are format-specific and can include untrusted metadata.
        raise HTTPException(415, "The image is unreadable. Use a valid JPEG or PNG.") from None
