"""IBANs from SEPA countries only, with each country's exact length (issue #7), and
bank-safe text in the GiroCode (issue #8). docs/girocode.md, sections 1 and 2.
"""

import random
import unicodedata

import pytest

from app.payments.girocode import (
    GiroCodeError,
    bank_safe_name,
    bank_safe_reference,
    build_epc_payload,
    girocode_reference,
    normalize_iban,
    payload_reference,
)

# One length per IBAN country code of the SEPA countries in EPC409-09 v8.0 (41 countries,
# plus Gibraltar), from the SWIFT IBAN Registry.
SEPA_LENGTHS = {
    "AD": 24, "AL": 28, "AT": 20, "BE": 16, "BG": 22, "CH": 21, "CY": 28, "CZ": 24,
    "DE": 22, "DK": 18, "EE": 20, "ES": 24, "FI": 18, "FR": 27, "GB": 22, "GI": 23,
    "GR": 27, "HR": 21, "HU": 28, "IE": 22, "IS": 26, "IT": 27, "LI": 21, "LT": 20,
    "LU": 20, "LV": 21, "MC": 27, "MD": 24, "ME": 22, "MK": 19, "MT": 31, "NL": 18,
    "NO": 15, "PL": 28, "PT": 25, "RO": 24, "RS": 22, "SE": 24, "SI": 19, "SK": 24,
    "SM": 27, "VA": 22,
}  # fmt: skip

# Territories in EPC409-09 that use another country's IBAN code (table in section 5).
TERRITORIES = {
    "AX": "FI",  # Åland Islands
    "GF": "FR",  # French Guiana
    "GP": "FR",  # Guadeloupe
    "MQ": "FR",  # Martinique
    "YT": "FR",  # Mayotte
    "RE": "FR",  # Réunion
    "BL": "FR",  # Saint Barthélemy
    "MF": "FR",  # Saint Martin (French part)
    "PM": "FR",  # Saint Pierre and Miquelon
    "GG": "GB",  # Guernsey
    "JE": "GB",  # Jersey
    "IM": "GB",  # Isle of Man
}


def iban(country: str, length: int, seed: int = 0) -> str:
    """A made-up IBAN with a correct checksum: country, check digits, then digits."""
    rng = random.Random(f"{country}{length}{seed}")
    bban = "".join(rng.choice("0123456789") for _ in range(length - 4))
    digits = "".join(str(int(ch, 36)) for ch in bban + country + "00")
    return f"{country}{98 - int(digits) % 97:02d}{bban}"


def test_the_list_has_41_countries_plus_gibraltar():
    assert len(SEPA_LENGTHS) == 42


@pytest.mark.parametrize(("country", "length"), sorted(SEPA_LENGTHS.items()))
def test_each_sepa_country_takes_its_own_length(country, length):
    valid = iban(country, length)
    assert normalize_iban(valid) == valid
    for wrong in (length - 1, length + 1):
        if wrong >= 15:
            with pytest.raises(GiroCodeError, match="wrong length") as exc:
                normalize_iban(iban(country, wrong))
            assert iban(country, wrong) not in str(exc.value)


@pytest.mark.parametrize(
    "example",
    [
        "DE89370400440532013000",  # documentation examples, not real accounts
        "GB29NWBK60161331926819",
        "FR1420041010050500013M02606",
        "NO9386011117947",
        "MT84MALT011000012345MTLCAST001S",
        "CH9300762011623852957",
    ],
)
def test_well_known_examples_with_letters_are_valid(example):
    assert normalize_iban(example) == example


@pytest.mark.parametrize(("territory", "uses"), sorted(TERRITORIES.items()))
def test_territories_use_the_iban_code_of_their_country(territory, uses):
    # Their own ISO code is never an IBAN prefix (EPC409-09, section 5)...
    with pytest.raises(GiroCodeError, match="not a SEPA country"):
        normalize_iban(iban(territory, SEPA_LENGTHS[uses]))
    # ...an account there has an IBAN of the country it belongs to.
    assert normalize_iban(iban(uses, SEPA_LENGTHS[uses])).startswith(uses)


@pytest.mark.parametrize(
    ("country", "length"),
    [("US", 22), ("PK", 24), ("TR", 26), ("BR", 29), ("UA", 29), ("SA", 24), ("XX", 22)],
)
def test_countries_outside_sepa_are_rejected_without_the_iban(country, length):
    outside = iban(country, length)
    with pytest.raises(GiroCodeError, match="not a SEPA country") as exc:
        normalize_iban(outside)
    assert outside not in str(exc.value)


# --- bank-safe text (issue #8) ---

# SEPA's basic Latin set (EPC217-08) plus the umlauts German banks accept, for names.
NAME_CHARS = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-?:().,'+ äöüÄÖÜß")
REFERENCE_CHARS = NAME_CHARS - set("äöüÄÖÜß")


@pytest.mark.parametrize(
    ("typed", "in_the_qr"),
    [
        ("Jürgen Weiß", "Jürgen Weiß"),  # banks compare the name: umlauts stay
        ("ÄÖÜ äöü ß", "ÄÖÜ äöü ß"),
        ("José Müller", "Jose Müller"),
        ("Zoë Brontë", "Zoe Bronte"),
        ("Łukasz Żółć", "Lukasz Zolc"),
        ("Søren Ærø", "Soren AEro"),
        ("François Œuvre", "Francois OEuvre"),
        ("Đorđe Ðukić", "Dorde Dukic"),
        ("Þór Ísaksson", "THor Isaksson"),
        ("Anna & Ben", "Anna + Ben"),
        ("O'Brien-Smith (Jr.)", "O'Brien-Smith (Jr.)"),
        ("Anna 🏖️ Schmidt", "Anna Schmidt"),
        ("Müller_Bau GmbH!", "Müller Bau GmbH"),
        ("Ali Khan 李明", "Ali Khan"),
        ("Mu\u0308ller", "Müller"),  # u + combining diaeresis, as some keyboards send it
        # Accents with no precomposed letter are dropped, never a space inside the word.
        ("\u1ecc\u0300\u1e63un Ad\u00e9", "Osun Ade"),
        ("Se\u0301\u0323gun", "Segun"),
        ("Müller\u2010Lüdenscheidt", "Müller-Lüdenscheidt"),  # Unicode hyphen
        ("Anna\u2011Lena", "Anna-Lena"),  # non-breaking hyphen
        ("  many   spaces  ", "many spaces"),
    ],
)
def test_names_keep_umlauts_and_lose_what_banks_refuse(typed, in_the_qr):
    assert bank_safe_name(typed) == in_the_qr


@pytest.mark.parametrize(
    ("typed", "in_the_qr"),
    [
        ("Quittie: 🏖️ Döner & Café", "Quittie: Doener + Cafe"),
        ("Straße Fußball", "Strasse Fussball"),
        ("ÄRGER Über Öl", "AeRGER Ueber Oel"),
        ("WG Einkauf", "WG Einkauf"),
        ("Łódź 2027", "Lodz 2027"),
    ],
)
def test_references_spell_umlauts_out(typed, in_the_qr):
    assert bank_safe_reference(typed) == in_the_qr


def test_random_text_only_ever_gives_allowed_characters():
    rng = random.Random(8)
    alphabet = [chr(c) for c in range(0x20, 0x3000) if unicodedata.category(chr(c))[0] != "C"]
    alphabet += ["🏖️", "🍕", "👨‍👩‍👧", "\u0308", "\u200d"]
    for _ in range(3000):
        text = "".join(rng.choice(alphabet) for _ in range(rng.randint(0, 30)))
        name, reference = bank_safe_name(text), bank_safe_reference(text)
        assert set(name) <= NAME_CHARS, (text, name)
        assert set(reference) <= REFERENCE_CHARS, (text, reference)
        assert name == name.strip() and "  " not in name
        assert reference == reference.strip() and "  " not in reference


@pytest.mark.parametrize(
    ("group_name", "reference"),
    [
        ("Flat 4B", "Quittie: Flat 4B"),
        ("🏖️ Döner & Café", "Quittie: Doener + Cafe"),
        ("🏖️", "Quittie"),
        ("🏖️ & 🍕", "Quittie"),  # a "+" alone is nothing usable
        ("李明", "Quittie"),
        ("", "Quittie"),
    ],
)
def test_the_reference_is_quittie_and_what_is_usable_of_the_group_name(group_name, reference):
    assert girocode_reference(group_name) == reference


def test_a_name_with_no_letters_left_cannot_make_a_girocode():
    with pytest.raises(GiroCodeError, match="name"):
        build_epc_payload("李明 🏖️", "DE89370400440532013000", 100)


def test_the_qr_code_holds_the_bank_safe_name_and_reference():
    payload = build_epc_payload("Łukasz Weiß", "DE89370400440532013000", 100, "Döner & Café")
    lines = payload.split("\n")
    assert (lines[5], lines[10]) == ("Lukasz Weiß", "Doener + Cafe")
    assert payload_reference(payload) == "Doener + Cafe"


def test_payload_reference_is_the_text_actually_in_the_qr_code():
    # A long name and amount leave no room for 140 characters: the text gets shortened.
    payload = build_epc_payload("Ä" * 70, "DE89370400440532013000", 99_999_999_999, "x" * 140)
    assert len(payload.encode("utf-8")) <= 331
    assert payload_reference(payload) == payload.split("\n")[10]
    assert len(payload_reference(payload)) < 140
    assert payload_reference(build_epc_payload("Max", "DE89370400440532013000", 100)) == ""
