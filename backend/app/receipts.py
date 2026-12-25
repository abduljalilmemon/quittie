"""POST /receipts/scan (docs/api.md, "Receipt scan"; issue #35).

Turns a receipt photo into a suggestion: shop, date, total and line items. It never
creates an expense; the user checks the suggestion and saves it with POST
/groups/{group_id}/expenses.

Order of work, so that only what reaches the AI counts and no database connection
is held while waiting:
1. login, then end that transaction (the connection goes back to the pool)
2. feature off (no ANTHROPIC_API_KEY): 503, nothing counted
3. read at most RECEIPT_MAX_BYTES of the body into memory, check and shrink the photo
   (app/receipt_photo.py), at most MAX_SCANS_AT_ONCE at a time and UPLOAD_SECONDS for
   the whole upload: a photo that fails, an upload that is too slow,
   or a scan refused as busy, is not counted
4. count the scan, per user and for all users, in one short transaction
5. call the AI (no database connection open)
6. check every value of the answer; unreadable or implausible values become null

The photo and the receipt's text are never stored or logged.
"""

import asyncio
import logging
import re
import threading
import unicodedata
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import ApiError, service_unavailable
from app.models import ReceiptScansPerDay, ReceiptScansPerUser, User
from app.money import MAX_AMOUNT_CENTS
from app.receipt_photo import PhotoRejected, one_at_a_time, prepare_photo
from app.receipt_reader import (
    ReceiptProviderError,
    ReceiptReader,
    ReceiptUnreadable,
    get_receipt_reader,
)
from app.settings import settings

logger = logging.getLogger(__name__)
router = APIRouter()

TZ = "Europe/Berlin"
MAX_TEXT = 100  # like an expense title
MAX_ITEMS = 50
EARLIEST = date(2000, 1, 1)
OTHER_CURRENCY_SIGNS = {"$", "US$", "£", "¥", "₣", "₺", "₽", "₹", "₩", "₪", "₫", "₴", "₦"}


class ReceiptItem(BaseModel):
    title: str | None
    amount_cents: int | None  # negative for discounts and deposit returns


class ReceiptSuggestion(BaseModel):
    shop: str | None
    date: date | None
    total_cents: int | None
    currency: Literal["EUR"] | None  # null: no currency readable, the user checks it
    items: list[ReceiptItem]
    # true/false: the items add up to the total or not. null: can't tell (no total,
    # no items, an unreadable item amount, or more than MAX_ITEMS items).
    items_match_total: bool | None


# --- 3. the photo ---------------------------------------------------------------

# Photos read and checked at the same time. Each holds up to RECEIPT_MAX_BYTES while it
# waits for the one-at-a-time decoding in app/receipt_photo.py. More: 503, not counted.
MAX_SCANS_AT_ONCE = 2
UPLOAD_SECONDS = 60  # for the whole upload, so slow ones cannot hold the slots
_slots_lock = threading.Lock()
_slots_used = 0


@contextmanager
def scan_slot() -> Iterator[None]:
    global _slots_used
    with _slots_lock:
        if _slots_used >= MAX_SCANS_AT_ONCE:
            raise ApiError(503, "busy", "Too many photos at once. Try again in a minute.")
        _slots_used += 1
    try:
        yield
    finally:
        with _slots_lock:
            _slots_used -= 1


async def read_body(request: Request, limit: int) -> bytes:
    """The request body, at most `limit` bytes, in memory only."""
    too_large = ApiError(413, "file_too_large", f"Use a photo of at most {limit // 1_000_000} MB.")
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > limit:
        raise too_large
    body = bytearray()
    try:
        async with asyncio.timeout(UPLOAD_SECONDS):  # the whole upload, not each chunk
            async for chunk in request.stream():
                body += chunk
                if len(body) > limit:
                    raise too_large
    except TimeoutError:
        raise ApiError(
            408, "upload_too_slow", "The upload took too long. Try again on a better connection."
        ) from None
    return bytes(body)


def checked_photo(data: bytes) -> bytes:
    with one_at_a_time():
        try:
            return prepare_photo(data, settings.receipt_max_megapixels)
        except PhotoRejected as rejected:
            raise ApiError(rejected.status, rejected.code, rejected.message) from None


# --- 4. the daily limits ----------------------------------------------------------


def _count_up(table, keys: dict, limit: int, session: Session) -> bool:
    """+1 on today's row unless it is at the limit. One statement, safe when racing."""
    if limit < 1:
        return False
    stmt = insert(table).values(**keys, count=1)
    stmt = stmt.on_conflict_do_update(
        index_elements=list(keys),
        set_={"count": table.count + 1},
        where=table.count < limit,
    ).returning(table.count)
    return session.execute(stmt).first() is not None


def claim_scan(session: Session, user_id: uuid.UUID) -> date:
    """Count one scan for the user and for everyone. Returns today's Berlin date."""
    try:
        today = session.scalar(select(func.date(func.timezone(TZ, func.now()))))
        if not _count_up(
            ReceiptScansPerUser,
            {"user_id": user_id, "day": today},
            settings.receipt_scans_per_user_per_day,
            session,
        ):
            raise ApiError(
                429,
                "scan_limit_reached",
                "You've used today's receipt scans. Try again tomorrow or enter it by hand.",
            )
        if not _count_up(
            ReceiptScansPerDay, {"day": today}, settings.receipt_scans_per_day, session
        ):
            raise ApiError(
                429,
                "scan_limit_reached_all",
                "Receipt scanning is used up for today. Try again tomorrow or enter it by hand.",
            )
        session.commit()
        return today
    except BaseException:
        session.rollback()  # the user's +1 too, if the total was full
        raise


# --- 6. checking the answer -------------------------------------------------------


def clean_text(value: Any) -> str | None:
    """Trimmed, without control or invisible formatting characters, at most MAX_TEXT."""
    if not isinstance(value, str):
        return None
    # Control characters (line breaks, tabs, NUL) separate words: they become spaces.
    # Other invisible ones (e.g. U+202E, which reverses text) are dropped.
    visible = "".join(
        " " if unicodedata.category(ch) == "Cc" else ch
        for ch in value
        if unicodedata.category(ch) == "Cc" or not unicodedata.category(ch).startswith("C")
    )
    text = " ".join(visible.split())[:MAX_TEXT].strip()
    return text or None


def clean_cents(value: Any, *, negative_ok: bool) -> int | None:
    if type(value) is not int:  # not bool, not float, not a string
        return None
    low = -MAX_AMOUNT_CENTS if negative_ok else 1
    return value if low <= value <= MAX_AMOUNT_CENTS else None


def clean_date(value: Any, today: date) -> date | None:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    try:
        day = date.fromisoformat(value)
    except ValueError:
        return None
    return day if EARLIEST <= day <= today else None


def clean_currency(value: Any) -> Literal["EUR"] | None:
    """EUR, or null if unclear. A clearly different currency is a 422."""
    if not isinstance(value, str):
        return None
    code = value.strip().upper()
    if code in ("EUR", "€", "EURO"):
        return "EUR"
    if re.fullmatch(r"[A-Z]{3}", code) or code in OTHER_CURRENCY_SIGNS:
        raise ApiError(
            422, "not_euro", "Quittie only works in euro for now. Enter this one by hand."
        )
    return None


def suggestion(answer: dict[str, Any], today: date) -> ReceiptSuggestion:
    currency = clean_currency(answer.get("currency"))
    total = clean_cents(answer.get("total_cents"), negative_ok=False)
    raw_items = answer.get("items")
    raw_items = raw_items if isinstance(raw_items, list) else []
    items = []
    for raw in raw_items[:MAX_ITEMS]:
        if not isinstance(raw, dict):
            continue
        item = ReceiptItem(
            title=clean_text(raw.get("title")),
            amount_cents=clean_cents(raw.get("amount_cents"), negative_ok=True),
        )
        if item.title is not None or item.amount_cents is not None:
            items.append(item)
    complete = len(raw_items) <= MAX_ITEMS and all(i.amount_cents is not None for i in items)
    match = None
    if total is not None and items and complete:
        match = sum(i.amount_cents for i in items) == total
    return ReceiptSuggestion(
        shop=clean_text(answer.get("shop")),
        date=clean_date(answer.get("date"), today),
        total_cents=total,
        currency=currency,
        items=items,
        items_match_total=match,
    )


# --- the endpoint -----------------------------------------------------------------


def read_receipt(reader: ReceiptReader, jpeg: bytes) -> dict[str, Any]:
    try:
        return reader.read(jpeg)
    except ReceiptUnreadable:
        raise ApiError(
            422,
            "receipt_unreadable",
            "This receipt can't be read. Try a sharper photo or enter it by hand.",
        ) from None
    except ReceiptProviderError as exc:
        logger.warning("Receipt scan failed at the AI provider: %s", exc.args[0])
        raise service_unavailable(
            "Receipt scanning failed. Try again or enter it by hand."
        ) from None


@router.post("/receipts/scan")
async def scan_receipt(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    reader: Annotated[ReceiptReader | None, Depends(get_receipt_reader)],
) -> ReceiptSuggestion:
    response.headers["Cache-Control"] = "no-store"
    user_id = user.id
    await run_in_threadpool(session.rollback)  # ends the login's transaction
    if reader is None:
        raise ApiError(503, "receipt_scan_unavailable", "Receipt scanning is not available.")
    with scan_slot():  # released before the AI call: then only the small JPEG is held
        photo = await read_body(request, settings.receipt_max_bytes)
        jpeg = await run_in_threadpool(checked_photo, photo)
        del photo
    today = await run_in_threadpool(claim_scan, session, user_id)
    answer = await run_in_threadpool(read_receipt, reader, jpeg)
    return suggestion(answer, today)
