"""GET /groups/{group_id}/payment-details (docs/api.md, "Settle-up")."""

import base64
import uuid
from datetime import UTC, datetime

import pytest

from app.models import BankAccount, User
from app.payments.girocode import build_epc_payload
from tests.test_expenses import created, exact, setup_group
from tests.test_groups import add_member, user_id
from tests.test_settlements import pay, recorded
from tests.tokens import bearer, token

IBAN = "DE89370400440532013000"  # documentation example, not a real account
SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))


def details(client, tok, gid, to_id, **params):
    return client.get(
        f"/groups/{gid}/payment-details",
        params={"to_user_id": str(to_id), **params},
        headers=bearer(tok),
    )


def owing_group(client, db, *, bank=True, paypal=True):
    """Jonas owes Sara 42.50 in "Flat 4B"; Lea is a member who owes nobody."""
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    created(client, SARA, gid, exact(sara, {jonas: 4250}))
    if bank:
        body = {"account_holder": "Sara Müller", "iban": IBAN, "bic": "COBADEFFXXX"}
        assert client.put("/me/bank-account", json=body, headers=bearer(SARA)).status_code == 200
    if paypal:
        client.patch("/me", json={"paypal_me": "saramueller"}, headers=bearer(SARA))
    return gid, sara, jonas, lea


def test_the_debtor_gets_everything_needed_to_pay(client, db):
    gid, sara, jonas, _ = owing_group(client, db)
    response = details(client, JONAS, gid, sara)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    svg = body["bank_transfer"].pop("girocode_svg")
    payload = build_epc_payload("Sara Müller", IBAN, 4250, "Quittie: Flat 4B", bic="COBADEFFXXX")
    assert body == {
        "to_user": {"id": str(sara), "name": "Sara"},
        "amount_cents": 4250,
        "reference": "Quittie: Flat 4B",
        "bank_transfer": {
            "account_holder": "Sara Müller",
            "iban": IBAN,
            "bic": "COBADEFFXXX",
            "girocode_payload": payload,
        },
        "paypal_me_url": "https://paypal.me/saramueller/42.50EUR",
    }
    assert payload.split("\n")[4:8] == ["COBADEFFXXX", "Sara Müller", IBAN, "EUR42.50"]
    prefix = "data:image/svg+xml;base64,"
    assert svg.startswith(prefix)
    assert base64.b64decode(svg[len(prefix) :]).lstrip().startswith(b"<?xml")


def test_a_part_of_the_debt(client, db):
    gid, sara, _, _ = owing_group(client, db)
    body = details(client, JONAS, gid, sara, amount_cents=1000).json()
    assert body["amount_cents"] == 1000
    assert body["bank_transfer"]["girocode_payload"].split("\n")[7] == "EUR10.00"
    assert body["paypal_me_url"] == "https://paypal.me/saramueller/10.00EUR"


@pytest.mark.parametrize("amount", [0, -1, 4251, "lots", 12.5])
def test_amount_must_be_from_1_to_what_you_owe(client, db, amount):
    gid, sara, _, _ = owing_group(client, db)
    response = details(client, JONAS, gid, sara, amount_cents=amount)
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == ["amount_cents"]


def test_only_for_someone_you_owe_right_now(client, db):
    gid, sara, jonas, lea = owing_group(client, db)
    for tok, to_id in ((SARA, jonas), (JONAS, jonas), (JONAS, lea), (LEA, sara)):
        response = details(client, tok, gid, to_id)
        assert response.status_code == 403, (tok, to_id)
        assert response.json()["error"]["code"] == "not_owed"
    recorded(client, JONAS, gid, pay(jonas, sara, 4250))  # paid in full
    assert details(client, JONAS, gid, sara).status_code == 403


def test_missing_payment_options_are_null(client, db):
    gid, sara, _, _ = owing_group(client, db, bank=False, paypal=False)
    body = details(client, JONAS, gid, sara).json()
    assert (body["bank_transfer"], body["paypal_me_url"]) == (None, None)


def test_without_bank_account_only_paypal(client, db):
    gid, sara, _, _ = owing_group(client, db, bank=False)
    body = details(client, JONAS, gid, sara).json()
    assert body["bank_transfer"] is None
    assert body["paypal_me_url"] == "https://paypal.me/saramueller/42.50EUR"


def rename(client, gid, name):
    response = client.patch(f"/groups/{gid}", json={"name": name}, headers=bearer(SARA))
    assert response.status_code == 200, response.text


@pytest.mark.parametrize(
    ("group_name", "reference"),
    [
        ("🏖️ Döner & Café", "Quittie: Doener + Cafe"),
        ("🏖️", "Quittie"),
    ],
)
def test_the_reference_is_exactly_the_text_in_the_qr_code(client, db, group_name, reference):
    gid, sara, _, _ = owing_group(client, db)
    rename(client, gid, group_name)
    body = details(client, JONAS, gid, sara).json()
    assert body["reference"] == reference
    lines = body["bank_transfer"]["girocode_payload"].split("\n")
    assert lines[10:] == [reference]
    # The saved name and the group name stay as typed.
    assert body["bank_transfer"]["account_holder"] == "Sara Müller"
    assert lines[5] == "Sara Müller"  # umlauts stay in the name: banks compare it
    group = client.get(f"/groups/{gid}", headers=bearer(SARA)).json()
    assert group["name"] == group_name


def test_the_qr_code_has_the_bank_safe_name_but_the_api_the_saved_one(client, db):
    gid, sara, _, _ = owing_group(client, db, bank=False)
    body = {"account_holder": "Łukasz Weiß", "iban": IBAN}
    assert client.put("/me/bank-account", json=body, headers=bearer(SARA)).status_code == 200
    transfer = details(client, JONAS, gid, sara).json()["bank_transfer"]
    assert transfer["account_holder"] == "Łukasz Weiß"
    assert transfer["girocode_payload"].split("\n")[5] == "Lukasz Weiß"


@pytest.mark.parametrize(
    "old_account",
    [
        # saved before the length check: valid checksum, one digit too many for Germany
        {"account_holder": "Sara Müller", "iban": "DE813704004405320130000"},
        # saved before SEPA-only: Pakistan
        {"account_holder": "Sara Müller", "iban": "PK36SCBL0000001123456702"},
        # saved before the Latin-letters rule
        {"account_holder": "李明", "iban": IBAN},
    ],
)
def test_an_old_account_that_breaks_the_new_rules_gives_no_bank_transfer(
    client, db, old_account, caplog
):
    gid, sara, _, _ = owing_group(client, db, bank=False)
    db.add(BankAccount(user_id=sara, bic=None, **old_account))  # straight in, as saved back then
    db.flush()
    response = details(client, JONAS, gid, sara)
    assert response.status_code == 200
    body = response.json()
    assert body["bank_transfer"] is None
    assert body["paypal_me_url"] == "https://paypal.me/saramueller/42.50EUR"  # PayPal still works
    assert body["reference"] == "Quittie: Flat 4B"
    assert old_account["iban"] not in caplog.text
    assert old_account["account_holder"] not in caplog.text


def test_a_deleted_user_has_no_payment_details(client, db):
    gid, (jonas,) = setup_group(client, db, JONAS)
    gone = uuid.uuid4()
    db.add(User(id=gone, name="Deleted user"))
    db.flush()
    add_member(db, gid, gone)
    created(client, JONAS, gid, exact(gone, {jonas: 700}))
    # Even if a row were left over, a deleted user's details are never shown.
    db.add(BankAccount(user_id=gone, account_holder="Left Over", iban=IBAN, bic=None))
    db.flush()
    db.query(User).filter(User.id == gone).update({"deleted_at": datetime.now(UTC)})
    body = details(client, JONAS, gid, gone).json()
    assert body["to_user"] == {"id": str(gone), "name": "Deleted user", "deleted": True}
    assert (body["bank_transfer"], body["paypal_me_url"]) == (None, None)


def test_not_a_member_unknown_group_or_user_give_404(client, db):
    gid, sara, _, _ = owing_group(client, db)
    outsider_tok = token()
    outsider = user_id(client, outsider_tok)
    for tok, g, to_id in (
        (outsider_tok, gid, sara),  # caller not a member
        (JONAS, str(uuid.uuid4()), sara),
        (JONAS, "x", sara),
        (JONAS, gid, outsider),  # the person isn't a member
        (JONAS, gid, uuid.uuid4()),
    ):
        response = details(client, tok, g, to_id)
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"


def test_bad_or_missing_to_user_id_is_422(client, db):
    gid, _, _, _ = owing_group(client, db)
    for params in ({}, {"to_user_id": "x"}):
        response = client.get(
            f"/groups/{gid}/payment-details", params=params, headers=bearer(JONAS)
        )
        assert response.status_code == 422
        assert list(response.json()["error"]["fields"]) == ["to_user_id"]


@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_needs_a_login(client, headers):
    url = f"/groups/{uuid.uuid4()}/payment-details?to_user_id={uuid.uuid4()}"
    assert client.get(url, headers=headers).status_code == 401
