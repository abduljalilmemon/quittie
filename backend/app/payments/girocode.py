"""GiroCode (EPC QR, EPC069-12) payloads and PayPal.me links.

See docs/girocode.md and docs/money-rules.md.

This module never logs anything, and its error messages never contain the IBAN.
"""

import re
from urllib.parse import quote

from app.money import MAX_AMOUNT_CENTS  # EUR 999,999,999.99, also the EPC maximum

MAX_NAME_CHARS = 70
MAX_REFERENCE_CHARS = 140
MAX_PAYLOAD_BYTES = 331

_IBAN_FORMAT = re.compile(r"[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}")
_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]+")
_PAYPAL_USERNAME = re.compile(r"[A-Za-z0-9]{1,64}")
# Bank (4 letters), country (2 letters), location (2), optional branch (3): 8 or 11.
_BIC_FORMAT = re.compile(r"[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?")


class GiroCodeError(ValueError):
    """Invalid input for a payment link. Messages never contain the IBAN."""


def check_amount(amount_cents: int) -> None:
    # bool is a subclass of int, so rule it out explicitly.
    if not isinstance(amount_cents, int) or isinstance(amount_cents, bool):
        raise GiroCodeError("amount_cents must be an int (cents)")
    if not 1 <= amount_cents <= MAX_AMOUNT_CENTS:
        raise GiroCodeError(f"amount must be between 1 and {MAX_AMOUNT_CENTS} cents")


def format_amount(amount_cents: int) -> str:
    """1234 -> "12.34". Integer maths only, never floats."""
    check_amount(amount_cents)
    return f"{amount_cents // 100}.{amount_cents % 100:02d}"


def normalize_iban(iban: str) -> str:
    """Remove spaces, uppercase, check format and the mod-97 checksum."""
    value = "".join(iban.split()).upper()
    if not _IBAN_FORMAT.fullmatch(value):
        raise GiroCodeError("IBAN has an invalid format")
    rearranged = value[4:] + value[:4]
    digits = "".join(str(int(ch, 36)) for ch in rearranged)  # A=10 ... Z=35
    if int(digits) % 97 != 1:
        raise GiroCodeError("IBAN checksum is wrong")
    return value


def normalize_bic(bic: str) -> str:
    """Strip and uppercase; 8 or 11 characters (docs/girocode.md, field 5)."""
    value = bic.strip().upper()
    if not _BIC_FORMAT.fullmatch(value):
        raise GiroCodeError("BIC must be 8 or 11 letters and digits")
    return value


def _clean_text(text: str) -> str:
    """Replace line breaks and other control characters with a space."""
    return " ".join(_CONTROL_CHARS.sub(" ", text).split())


def _join(fields: list[str]) -> str:
    # No line break after the last field that is used.
    while fields and fields[-1] == "":
        fields.pop()
    return "\n".join(fields)


def build_epc_payload(
    name: str, iban: str, amount_cents: int, reference: str = "", bic: str | None = None
) -> str:
    """Build the text for a GiroCode (EPC QR, version 002, UTF-8, SEPA credit transfer).

    The BIC is optional in version 002; line 5 stays empty without one.

    Name is cut to 70 characters and reference to 140. If the payload is still over
    331 bytes, the reference is shortened first, then the name.
    """
    amount = "EUR" + format_amount(amount_cents)
    iban = normalize_iban(iban)
    bic = normalize_bic(bic) if bic else ""
    name = _clean_text(name)[:MAX_NAME_CHARS]
    if not name:
        raise GiroCodeError("name is required")
    reference = _clean_text(reference)[:MAX_REFERENCE_CHARS]

    while True:
        payload = _join(["BCD", "002", "1", "SCT", bic, name, iban, amount, "", "", reference])
        if len(payload.encode("utf-8")) <= MAX_PAYLOAD_BYTES:
            return payload
        # Slicing a str cuts whole characters, never half a UTF-8 sequence.
        if reference:
            reference = reference[:-1].rstrip()
        else:
            name = name[:-1].rstrip()


def paypal_me_link(username: str, amount_cents: int) -> str:
    """https://paypal.me/<username>/12.34EUR. Integer maths only, never floats.

    The username must be letters and digits only, so it can't change the URL.
    """
    if not _PAYPAL_USERNAME.fullmatch(username):
        raise GiroCodeError("PayPal.me name must be 1 to 64 letters or digits")
    return f"https://paypal.me/{quote(username, safe='')}/{format_amount(amount_cents)}EUR"
