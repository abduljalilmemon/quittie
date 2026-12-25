"""Receipt photos: check them, shrink them, strip their metadata. In memory only.

The photo is never written to disk or to a log. What leaves this module is a new
JPEG with no metadata at all (no GPS location, no camera data, no comments).

Memory (Render's free server is small): the size in pixels is read from the file
header before anything is decoded; JPEGs are decoded at 1/2, 1/4 or 1/8 size
right away (libjpeg "draft" mode); PNG and WebP, which can't be, have lower pixel
caps; and only one photo is decoded at a time.
"""

import io
import threading
from collections.abc import Iterator
from contextlib import contextmanager

from PIL import Image, ImageOps, UnidentifiedImageError

# The most a current Claude model uses (docs: "Resolution and token cost", 2,576 px
# long edge): anything larger is downscaled by the API anyway.
LONG_EDGE = 2576
JPEG_QUALITY = 85
# PNG and WebP can't be decoded at a smaller size, so they get lower caps than
# RECEIPT_MAX_MEGAPIXELS. Measured peak memory while decoding (25 Dec 2026, Pillow 13):
# JPEG 50 MP +96 MB (draft mode), PNG 50 MP +268 MB, PNG 40 MP ~+215 MB,
# WebP 16 MP +251 MB, WebP 50 MP +775 MB. The API itself uses about 130 MB.
FORMAT_MAX_MEGAPIXELS = {"JPEG": 50, "PNG": 40, "WEBP": 16}
BUSY_TIMEOUT_SECONDS = 30

_one_at_a_time = threading.BoundedSemaphore(1)


class PhotoRejected(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def unsupported() -> PhotoRejected:
    return PhotoRejected(415, "unsupported_image", "Use a JPEG, PNG or WebP photo.")


def invalid() -> PhotoRejected:
    return PhotoRejected(422, "invalid_image", "This photo can't be read. Try another one.")


def sniff(data: bytes) -> str | None:
    """The real format, from the file's first bytes. The name and Content-Type don't count."""
    if data.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    return None


def webp_size(data: bytes) -> tuple[int, int] | None:
    """Width and height from a WebP header (RFC 9649), without decoding.

    Needed because Pillow's WebP decoder sets aside memory for the whole picture as
    soon as the file is opened: about 400 MB for 50 MP, before the size can be checked.
    """
    chunk = data[12:16]
    if chunk == b"VP8X" and len(data) >= 30:
        return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
        width = int.from_bytes(data[26:28], "little") & 0x3FFF
        height = int.from_bytes(data[28:30], "little") & 0x3FFF
        return width, height
    if chunk == b"VP8L" and len(data) >= 25 and data[20] == 0x2F:
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    return None


@contextmanager
def one_at_a_time() -> Iterator[None]:
    if not _one_at_a_time.acquire(timeout=BUSY_TIMEOUT_SECONDS):
        raise PhotoRejected(503, "busy", "Too many photos at once. Try again in a minute.")
    try:
        yield
    finally:
        _one_at_a_time.release()


def _check_pixels(width: int, height: int, kind: str, max_megapixels: int) -> None:
    limit = min(max_megapixels, FORMAT_MAX_MEGAPIXELS[kind])
    if width * height > limit * 1_000_000:
        raise PhotoRejected(413, "image_too_large", f"Use a photo of at most {limit} megapixels.")


def _target(width: int, height: int) -> tuple[int, int]:
    scale = min(1.0, LONG_EDGE / max(width, height))
    return max(1, round(width * scale)), max(1, round(height * scale))


def _to_rgb(img: Image.Image) -> Image.Image:
    if img.mode == "RGB":
        return img
    if img.mode in ("RGBA", "LA") or "transparency" in img.info:
        rgba = img.convert("RGBA")
        background = Image.new("RGB", rgba.size, "white")
        background.paste(rgba, mask=rgba.getchannel("A"))
        return background
    return img.convert("RGB")


def prepare_photo(data: bytes, max_megapixels: int) -> bytes:
    """A JPEG of at most LONG_EDGE px, upright, without metadata. Raises PhotoRejected."""
    kind = sniff(data)
    if kind is None:
        raise unsupported()
    if kind == "WEBP":
        size = webp_size(data)
        if size is None:
            raise invalid()
        _check_pixels(*size, kind, max_megapixels)
    try:
        # formats=[kind]: only that decoder may run, whatever else the bytes claim.
        with Image.open(io.BytesIO(data), formats=[kind]) as img:
            width, height = img.size  # from the header: nothing is decoded yet
            _check_pixels(width, height, kind, max_megapixels)
            if getattr(img, "n_frames", 1) > 1:
                raise PhotoRejected(422, "animated_image", "Use a still photo, not an animation.")
            target = _target(width, height)
            if kind == "JPEG":
                img.draft("RGB", target)  # decode at a smaller size straight away
            img.thumbnail(target, Image.Resampling.LANCZOS, reducing_gap=None)
            upright = ImageOps.exif_transpose(img)  # uses the orientation, then drops it
            rgb = _to_rgb(upright)
            out = io.BytesIO()
            # No exif=, icc_profile= or comment=: Pillow then writes no metadata.
            rgb.save(out, "JPEG", quality=JPEG_QUALITY, optimize=True)
            return out.getvalue()
    except PhotoRejected:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError, SyntaxError):
        raise invalid() from None
