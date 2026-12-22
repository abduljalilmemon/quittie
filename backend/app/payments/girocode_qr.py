"""GiroCode QR images (PNG and SVG) from an EPC payload made by build_epc_payload.

EPC069-12 rules: byte mode, UTF-8, error correction level M, at most QR version 13.
See docs/girocode.md. Like girocode.py, this module never logs anything.
"""

import io

import segno

from app.payments.girocode import MAX_PAYLOAD_BYTES, GiroCodeError

MAX_QR_VERSION = 13  # 13-M holds exactly 331 bytes
SCALE = 10  # pixels per module in the PNG, easy to scan from a screen
BORDER = 4  # the standard white "quiet zone" around the code, in modules


def epc_qr(payload: str) -> segno.QRCode:
    """Make the QR code for a GiroCode payload. Raises GiroCodeError if it does not fit."""
    if not payload.startswith("BCD\n"):
        raise GiroCodeError("payload is not an EPC GiroCode (use build_epc_payload)")
    data = payload.encode("utf-8")
    if len(data) > MAX_PAYLOAD_BYTES:
        raise GiroCodeError(f"payload is over {MAX_PAYLOAD_BYTES} bytes")
    # Bytes in, so segno can't pick ISO-8859-1. boost_error=False keeps level M:
    # by default segno raises the level when there is room.
    qr = segno.make(data, error="M", boost_error=False, mode="byte", micro=False)
    if qr.version > MAX_QR_VERSION:  # can't happen within 331 bytes; kept as a guard
        raise GiroCodeError(f"QR code is over version {MAX_QR_VERSION}")
    return qr


def epc_qr_png(payload: str) -> bytes:
    buffer = io.BytesIO()
    epc_qr(payload).save(buffer, kind="png", scale=SCALE, border=BORDER)
    return buffer.getvalue()


def epc_qr_svg(payload: str) -> str:
    buffer = io.BytesIO()
    epc_qr(payload).save(buffer, kind="svg", scale=SCALE, border=BORDER)
    return buffer.getvalue().decode("utf-8")
