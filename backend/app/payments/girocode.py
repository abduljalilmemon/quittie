"""GiroCode (EPC QR, EPC069-12) payloads and PayPal.me links.

See docs/girocode.md and docs/money-rules.md.

This module never logs anything, and its error messages never contain the IBAN.
"""

import re
import unicodedata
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


# IBAN length per IBAN country code, for the countries in SEPA (EPC409-09 v8.0, 24 Dec
# 2025: 27 EU + 3 EEA + 11 non-EEA countries, plus Gibraltar). Lengths: all 42 checked
# against python-stdnum's iban.dat (generated from SWIFT IBAN Registry release 101);
# not read from SWIFT's own file. A GiroCode is a SEPA credit transfer, so other
# countries are refused.
# Territories have no IBAN code of their own: Åland uses FI; French Guiana, Guadeloupe,
# Martinique, Mayotte, Réunion, Saint Barthélemy, Saint Martin and Saint Pierre and
# Miquelon use FR; Guernsey, Jersey and the Isle of Man use GB; the Azores and Madeira
# use PT; the Canary Islands use ES. See docs/girocode.md, section 1.
SEPA_IBAN_LENGTHS = {
    "AD": 24, "AL": 28, "AT": 20, "BE": 16, "BG": 22, "CH": 21, "CY": 28, "CZ": 24,
    "DE": 22, "DK": 18, "EE": 20, "ES": 24, "FI": 18, "FR": 27, "GB": 22, "GI": 23,
    "GR": 27, "HR": 21, "HU": 28, "IE": 22, "IS": 26, "IT": 27, "LI": 21, "LT": 20,
    "LU": 20, "LV": 21, "MC": 27, "MD": 24, "ME": 22, "MK": 19, "MT": 31, "NL": 18,
    "NO": 15, "PL": 28, "PT": 25, "RO": 24, "RS": 22, "SE": 24, "SI": 19, "SK": 24,
    "SM": 27, "VA": 22,
}  # fmt: skip

# Bank-safe text (docs/girocode.md, section 2): SEPA's basic Latin character set
# (EPC217-08). Names also keep German umlauts and ß, because banks compare the name
# with the account (Verification of Payee); references spell them out, since a bank
# outside Germany may not accept them.
_BASIC_LATIN = frozenset(
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-?:().,'+ "
)
_UMLAUTS = {"ä": "ae", "ö": "oe", "ü": "ue", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue", "ß": "ss"}
# Letters that Unicode doesn't split into a base letter and an accent.
_SPELLED = {
    "&": "+", "Ł": "L", "ł": "l", "Ø": "O", "ø": "o", "Đ": "D", "đ": "d", "Ð": "D",
    "ð": "d", "Æ": "AE", "æ": "ae", "Œ": "OE", "œ": "oe", "Þ": "TH", "þ": "th",
    "ẞ": "SS", "ı": "i", "Ħ": "H", "ħ": "h", "Ŀ": "L", "ŀ": "l", "Ŧ": "T", "ŧ": "t",
    "ĸ": "k", "\u2018": "'", "\u2019": "'", "\u02bc": "'", "`": "'", "\u2010": "-",
    "\u2011": "-", "\u2013": "-", "\u2014": "-",
}  # fmt: skip
_LATIN_LETTER = re.compile(r"[A-Za-zÄÖÜäöüß]")
_LETTER_OR_DIGIT = re.compile(r"[A-Za-z0-9]")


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
    """Remove spaces, uppercase; check format, SEPA country, its length, and the checksum."""
    value = "".join(iban.split()).upper()
    if not _IBAN_FORMAT.fullmatch(value):
        raise GiroCodeError("IBAN has an invalid format")
    length = SEPA_IBAN_LENGTHS.get(value[:2])
    if length is None:
        raise GiroCodeError("IBAN country is not a SEPA country")
    if len(value) != length:
        raise GiroCodeError("IBAN has the wrong length for its country")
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


def _bank_safe(text: str, keep_umlauts: bool) -> str:
    out = []
    for ch in unicodedata.normalize("NFC", _clean_text(text)):
        if ch in _BASIC_LATIN:
            out.append(ch)
        elif ch in _UMLAUTS:
            out.append(ch if keep_umlauts else _UMLAUTS[ch])
        elif ch in _SPELLED:
            out.append(_SPELLED[ch])
        elif unicodedata.combining(ch):
            continue  # an accent with no precomposed letter (Ọ̀): drop it, keep the word
        else:
            # é -> e, ż -> z: keep the base letter, drop the accent. Anything else
            # (emoji, other scripts, symbols) becomes a space.
            base = "".join(c for c in unicodedata.normalize("NFKD", ch) if c in _BASIC_LATIN)
            out.append(base or " ")
    return " ".join("".join(out).split())


def bank_safe_name(text: str) -> str:
    """The account holder's name as it goes into a GiroCode: umlauts and ß stay."""
    return _bank_safe(text, keep_umlauts=True)


def bank_safe_reference(text: str) -> str:
    """The reference as it goes into a GiroCode: ä -> ae, ö -> oe, ü -> ue, ß -> ss."""
    return _bank_safe(text, keep_umlauts=False)


def has_latin_letters(text: str) -> bool:
    """False if the name keeps no letter in a GiroCode (then it can't be used there)."""
    return bool(_LATIN_LETTER.search(bank_safe_name(text)))


def girocode_reference(group_name: str) -> str:
    """'Quittie: <group name>', bank-safe; just 'Quittie' if nothing of the name is usable."""
    group = bank_safe_reference(group_name)
    return f"Quittie: {group}" if _LETTER_OR_DIGIT.search(group) else "Quittie"


def payload_reference(payload: str) -> str:
    """The reference actually in a payload from build_epc_payload (it may be shortened)."""
    lines = payload.split("\n")
    return lines[10] if len(lines) > 10 else ""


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

    Name and reference are made bank-safe (bank_safe_name, bank_safe_reference), then
    cut to 70 and 140 characters. If the payload is still over 331 bytes, the reference
    is shortened first, then the name. Use payload_reference for the text that's in it.
    """
    amount = "EUR" + format_amount(amount_cents)
    iban = normalize_iban(iban)
    bic = normalize_bic(bic) if bic else ""
    name = bank_safe_name(name)[:MAX_NAME_CHARS].rstrip()
    if not _LATIN_LETTER.search(name):
        raise GiroCodeError("name has no letters a bank accepts")
    reference = bank_safe_reference(reference)[:MAX_REFERENCE_CHARS].rstrip()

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
