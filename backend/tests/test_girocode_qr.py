import struct
import zlib

import pytest
import segno

from app.payments.girocode import GiroCodeError, build_epc_payload
from app.payments.girocode_qr import epc_qr, epc_qr_png, epc_qr_svg

# Standard documentation example IBAN, not a real account.
IBAN = "DE89370400440532013000"
PAYLOAD = build_epc_payload("Max Mustermann", IBAN, 1234, "Quittie: WG Einkauf")
# The longest payload build_epc_payload can make: exactly 331 bytes.
LONGEST = build_epc_payload("Ä" * 70, IBAN, 99_999_999_999, "ü" * 140)


def _png_pixels(png: bytes) -> tuple[int, int, list[list[int]]]:
    """Tiny PNG reader for the tests: (width, height, rows of 0 = black / 1 = white)."""
    assert png[:8] == b"\x89PNG\r\n\x1a\n"
    pos, idat, header = 8, b"", None
    while pos < len(png):
        (length,) = struct.unpack(">I", png[pos : pos + 4])
        kind, data = png[pos + 4 : pos + 8], png[pos + 8 : pos + 8 + length]
        if kind == b"IHDR":
            header = struct.unpack(">IIBBBBB", data)
        elif kind == b"IDAT":
            idat += data
        pos += 12 + length
    width, height, bit_depth, _color, _c, _f, interlace = header
    assert (bit_depth, interlace) == (1, 0)  # 1 bit per pixel, not interlaced
    raw = zlib.decompress(idat)
    row_len = (width + 7) // 8
    rows, previous = [], bytes(row_len)
    for y in range(height):
        line = raw[y * (row_len + 1) : (y + 1) * (row_len + 1)]
        filter_type, data = line[0], line[1:]
        assert filter_type in (0, 2)  # segno uses "none" and "up" (same as the row above)
        if filter_type == 2:
            data = bytes((a + b) % 256 for a, b in zip(data, previous, strict=True))
        previous = data
        bits = "".join(f"{b:08b}" for b in data)[:width]
        rows.append([int(bit) for bit in bits])
    return width, height, rows


def test_payload_fits_and_uses_error_level_m():
    qr = epc_qr(PAYLOAD)
    assert qr.error == "M"
    assert qr.mode == "byte"
    assert not qr.is_micro


def test_error_level_is_not_boosted_for_short_payloads():
    # segno raises the level to Q or H when the data has room in the same version.
    # A short IBAN (Norway, 15 chars, the IBAN registry example) and a short name
    # make a 45-byte payload, where segno would pick Q. The EPC standard wants M.
    payload = build_epc_payload("Kari N", "NO9386011117947", 1)
    assert len(payload.encode("utf-8")) == 45
    assert epc_qr(payload).error == "M"


def test_longest_allowed_payload_fits_in_version_13():
    assert len(LONGEST.encode("utf-8")) == 331
    assert epc_qr(LONGEST).version <= 13


def test_payload_over_331_bytes_is_rejected():
    with pytest.raises(GiroCodeError, match="331"):
        epc_qr(LONGEST + "x")


def test_non_epc_text_is_rejected():
    with pytest.raises(GiroCodeError, match="EPC"):
        epc_qr("https://example.com")


def test_umlauts_are_encoded_as_utf8():
    payload = build_epc_payload("Jürgen Größe", IBAN, 500, "Café")
    utf8 = segno.make(
        payload.encode("utf-8"), error="M", boost_error=False, mode="byte", micro=False
    )
    latin1 = segno.make(
        payload.encode("latin-1"), error="M", boost_error=False, mode="byte", micro=False
    )
    assert epc_qr(payload).matrix == utf8.matrix
    assert epc_qr(payload).matrix != latin1.matrix


def test_png_is_a_valid_image():
    assert epc_qr_png(PAYLOAD)[:8] == b"\x89PNG\r\n\x1a\n"


def test_png_has_scale_10_and_a_white_border_of_4_modules():
    modules = epc_qr(PAYLOAD).symbol_size(border=0)[0]
    width, height, rows = _png_pixels(epc_qr_png(PAYLOAD))
    assert width == height == (modules + 2 * 4) * 10

    border = 4 * 10  # pixels
    for y, row in enumerate(rows):
        if y < border or y >= height - border:
            assert all(row), f"row {y} of the border is not white"
        else:
            assert all(row[:border]) and all(row[-border:]), f"row {y}: side border not white"
    # The finder pattern (top-left corner of the code itself) starts right after the border.
    assert rows[border][border] == 0


def test_svg_is_a_valid_image():
    svg = epc_qr_svg(PAYLOAD)
    assert svg.startswith("<?xml") or svg.startswith("<svg")
    assert "</svg>" in svg
