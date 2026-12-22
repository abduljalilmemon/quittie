"""Make a GiroCode PNG to test with a banking app.

Run from backend/:  uv run python -m scripts.make_girocode

Asks for the details with prompts, not command-line arguments, so the IBAN
stays out of the shell history. Saves the PNG in backend/girocodes/ (git-ignored)
and prints only the file path, never the IBAN.
"""

import os
import re
import sys
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

from app.payments.girocode import GiroCodeError, build_epc_payload, check_amount
from app.payments.girocode_qr import epc_qr_png

OUTPUT_DIR = Path(__file__).resolve().parents[1] / "girocodes"

_AMOUNT = re.compile(r"([0-9]+)(?:[.,]([0-9]{1,2}))?")


def parse_amount_cents(text: str) -> int:
    """'12,34' or '12.34' or '12' -> cents. Strings and ints only, never floats."""
    match = _AMOUNT.fullmatch(text.strip())
    if not match:
        raise ValueError("amount must look like 12,34 or 12.34")
    euros, cents = match.group(1), (match.group(2) or "").ljust(2, "0")
    amount = int(euros) * 100 + int(cents)
    check_amount(amount)
    return amount


def _write_new_file(path: Path, data: bytes) -> None:
    # Fails if the file exists. 0o600: only the owner can read it (on Linux and macOS).
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0)
    fd = os.open(path, flags, 0o600)
    try:
        with open(fd, "wb") as f:
            f.write(data)
    except OSError:
        path.unlink(missing_ok=True)  # never leave half an image with the IBAN behind
        raise


def main(ask: Callable[[str], str] = input, out_dir: Path = OUTPUT_DIR) -> int:
    name = ask("Name (the bank account holder's name): ")
    iban = ask("IBAN: ")
    amount_text = ask("Amount in EUR (e.g. 12,34): ")
    reference = ask("Reference (optional): ")

    try:
        amount_cents = parse_amount_cents(amount_text)
        png = epc_qr_png(build_epc_payload(name, iban, amount_cents, reference))
    except (GiroCodeError, ValueError) as error:
        # Our error messages never contain the IBAN.
        print(f"Error: {error}", file=sys.stderr)
        return 1
    del iban  # not needed any more

    path = out_dir / f"girocode-{datetime.now():%Y%m%d-%H%M%S}.png"
    try:
        out_dir.mkdir(exist_ok=True)
        _write_new_file(path, png)
    except FileExistsError:
        print("Error: a file with this name exists, try again in a second", file=sys.stderr)
        return 1
    except OSError as error:
        print(f"Error: could not save the image: {error}", file=sys.stderr)
        return 1

    print(f"Saved: {path}")
    print("This image contains your IBAN. Delete the file after the scan.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
