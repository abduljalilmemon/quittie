"""Cursors for paged lists (docs/api.md, "Conventions").

A cursor holds the sort values of the last item on a page, so the next page starts right
after it: nothing repeats or goes missing when items share a value or new ones arrive.
"""

import base64
import binascii
import json
from datetime import datetime

from app.errors import invalid

MAX_CURSOR_LENGTH = 200  # ours are about 130 characters


def encode_cursor(*values: str) -> str:
    raw = json.dumps(list(values))
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def bad_cursor():
    return invalid({"cursor": "Invalid cursor."})


def decode_cursor(cursor: str, count: int) -> list[str]:
    """The values in the cursor, or a 422 for anything we didn't make."""
    try:
        if len(cursor) > MAX_CURSOR_LENGTH:
            raise ValueError
        values = json.loads(base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4)))
    except (binascii.Error, ValueError, TypeError, RecursionError):
        raise bad_cursor() from None
    if not isinstance(values, list) or len(values) != count:
        raise bad_cursor()
    if not all(isinstance(v, str) for v in values):
        raise bad_cursor()
    return values


def timestamp(value: str) -> datetime:
    when = datetime.fromisoformat(value)
    if when.tzinfo is None:
        raise ValueError("cursor time without a time zone")
    return when


def parse(cursor: str, *parsers) -> tuple:
    """decode_cursor, then each value through its parser (e.g. uuid.UUID)."""
    values = decode_cursor(cursor, len(parsers))
    try:
        return tuple(p(v) for p, v in zip(parsers, values, strict=True))
    except ValueError:
        raise bad_cursor() from None
