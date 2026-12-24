import pytest

from app.payments.girocode import GiroCodeError, build_epc_payload, paypal_me_link

# Standard documentation example IBAN, not a real account.
IBAN = "DE89370400440532013000"


def test_valid_payload_line_by_line():
    payload = build_epc_payload("Max Mustermann", IBAN, 1234, "Quittie: WG Einkauf")
    assert payload.split("\n") == [
        "BCD",  # service tag
        "002",  # version (BIC optional)
        "1",  # character set: UTF-8
        "SCT",  # SEPA credit transfer
        "",  # BIC (empty)
        "Max Mustermann",  # beneficiary name
        IBAN,  # IBAN
        "EUR12.34",  # amount
        "",  # purpose code (empty)
        "",  # structured reference (empty)
        "Quittie: WG Einkauf",  # remittance text
    ]


def test_no_trailing_line_break_without_reference():
    payload = build_epc_payload("Max Mustermann", IBAN, 1234)
    assert payload.endswith("\nEUR12.34")


@pytest.mark.parametrize(
    ("cents", "expected"),
    [(1, "EUR0.01"), (10, "EUR0.10"), (100, "EUR1.00"), (123456, "EUR1234.56")],
)
def test_cents_formatting(cents, expected):
    assert build_epc_payload("Max", IBAN, cents).split("\n")[7] == expected


def test_maximum_amount_is_allowed():
    assert build_epc_payload("Max", IBAN, 99_999_999_999).split("\n")[7] == "EUR999999999.99"


@pytest.mark.parametrize("cents", [0, -1, -1234, 100_000_000_000])
def test_out_of_range_amounts_are_rejected(cents):
    with pytest.raises(GiroCodeError, match="amount"):
        build_epc_payload("Max", IBAN, cents)


@pytest.mark.parametrize("cents", [12.34, "1234", True])
def test_non_int_amounts_are_rejected(cents):
    with pytest.raises(GiroCodeError, match="amount"):
        build_epc_payload("Max", IBAN, cents)


def test_iban_spaces_removed_and_uppercased():
    payload = build_epc_payload("Max", "de89 3704 0044 0532 0130 00", 100)
    assert payload.split("\n")[6] == IBAN


def test_bad_iban_checksum_is_rejected_without_leaking_the_iban():
    bad = "DE89370400440532013001"  # last digit changed
    with pytest.raises(GiroCodeError, match="IBAN") as exc:
        build_epc_payload("Max", bad, 100)
    assert bad not in str(exc.value)


@pytest.mark.parametrize("bad", ["", "DE89", "1234370400440532013000", "DE89-3704-0044-0532"])
def test_bad_iban_format_is_rejected(bad):
    with pytest.raises(GiroCodeError, match="IBAN"):
        build_epc_payload("Max", bad, 100)


def test_too_long_name_is_cut_to_70_characters():
    name = "Ä" * 80  # 2 bytes each in UTF-8: cut by characters, never mid-character
    assert build_epc_payload(name, IBAN, 100).split("\n")[5] == "Ä" * 70


def test_empty_name_is_rejected():
    with pytest.raises(GiroCodeError, match="name"):
        build_epc_payload("  \n ", IBAN, 100)


def test_too_long_reference_is_cut_to_140_characters():
    assert build_epc_payload("Max", IBAN, 100, "x" * 200).split("\n")[10] == "x" * 140


def test_line_breaks_in_name_and_reference_are_removed():
    payload = build_epc_payload("Max\nMustermann", IBAN, 100, "WG\r\nEinkauf")
    lines = payload.split("\n")
    assert len(lines) == 11
    assert lines[5] == "Max Mustermann"
    assert lines[10] == "WG Einkauf"


def test_payload_never_exceeds_331_bytes():
    payload = build_epc_payload("Ä" * 70, IBAN, 99_999_999_999, "ü" * 140)
    assert len(payload.encode("utf-8")) <= 331
    assert payload.split("\n")[5] == "Ä" * 70  # the text is shortened first, not the name


def test_paypal_me_link():
    assert paypal_me_link("maxmustermann", 1234) == "https://paypal.me/maxmustermann/12.34EUR"


@pytest.mark.parametrize(("cents", "amount"), [(1, "0.01"), (10, "0.10"), (100, "1.00")])
def test_paypal_me_link_cents_formatting(cents, amount):
    assert paypal_me_link("max", cents) == f"https://paypal.me/max/{amount}EUR"


@pytest.mark.parametrize("cents", [0, -1, 12.34])
def test_paypal_me_link_rejects_bad_amounts(cents):
    with pytest.raises(GiroCodeError, match="amount"):
        paypal_me_link("max", cents)


@pytest.mark.parametrize(
    "username", ["", "max mustermann", "max/../evil", "max?x=1", "max.m", "m" * 65]
)
def test_paypal_me_link_rejects_bad_usernames(username):
    with pytest.raises(GiroCodeError, match="PayPal"):
        paypal_me_link(username, 100)


@pytest.mark.parametrize("bic", ["cobadeffxxx", "COBADEFF", " COBADEFFXXX "])
def test_bic_goes_in_line_5_uppercased(bic):
    payload = build_epc_payload("Max", IBAN, 100, bic=bic)
    assert payload.split("\n")[4] == bic.strip().upper()


def test_no_bic_leaves_line_5_empty():
    assert build_epc_payload("Max", IBAN, 100, bic=None).split("\n")[4] == ""


@pytest.mark.parametrize("bad", ["COBA", "COBADEFF1", "COBADEFFXXXX", "12BADEFF", "COBA DEFF"])
def test_bad_bic_is_rejected_without_repeating_it(bad):
    with pytest.raises(GiroCodeError) as error:
        build_epc_payload("Max", IBAN, 100, bic=bad)
    assert bad.upper() not in str(error.value)
