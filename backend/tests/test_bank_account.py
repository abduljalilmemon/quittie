"""PUT/DELETE /me/bank-account and bank_account in GET /me (docs/api.md, "Profile")."""

import pytest

from tests.tokens import bearer, token

# The standard documentation example IBAN (docs/girocode.md), not a real account.
IBAN = "DE89370400440532013000"
SARA, JONAS = token(user_metadata={"name": "Sara"}), token(user_metadata={"name": "Jonas"})
ACCOUNT = {"account_holder": "Sara Müller", "iban": "de89 3704 0044 0532 0130 00", "bic": None}


def put(client, tok, body):
    return client.put("/me/bank-account", json=body, headers=bearer(tok))


def me(client, tok) -> dict:
    return client.get("/me", headers=bearer(tok)).json()


def test_no_bank_account_at_first(client):
    assert me(client, SARA)["bank_account"] is None


def test_put_saves_the_iban_without_spaces_and_uppercase(client):
    response = put(client, SARA, ACCOUNT)
    assert response.status_code == 200
    saved = {"account_holder": "Sara Müller", "iban": IBAN, "bic": None}
    assert response.json() == saved
    assert response.headers["cache-control"] == "no-store"
    assert me(client, SARA)["bank_account"] == saved


def test_put_replaces_and_takes_an_optional_bic(client):
    put(client, SARA, ACCOUNT)
    response = put(client, SARA, {**ACCOUNT, "account_holder": " S. Müller ", "bic": "cobadeffxxx"})
    assert response.status_code == 200
    assert response.json() == {"account_holder": "S. Müller", "iban": IBAN, "bic": "COBADEFFXXX"}
    assert me(client, SARA)["bank_account"]["bic"] == "COBADEFFXXX"


def test_each_user_only_sets_their_own(client):
    put(client, SARA, ACCOUNT)
    assert me(client, JONAS)["bank_account"] is None
    put(client, JONAS, {**ACCOUNT, "account_holder": "Jonas"})
    assert me(client, SARA)["bank_account"]["account_holder"] == "Sara Müller"


def test_delete_removes_it_and_can_be_repeated(client):
    put(client, SARA, ACCOUNT)
    for _ in range(2):
        response = client.delete("/me/bank-account", headers=bearer(SARA))
        assert response.status_code == 204
        assert response.content == b""
    assert me(client, SARA)["bank_account"] is None


@pytest.mark.parametrize(
    ("body", "field", "message"),
    [
        ({**ACCOUNT, "iban": "DE89370400440532013001"}, "iban", "IBAN checksum is wrong"),
        ({**ACCOUNT, "iban": "DE89"}, "iban", None),
        # valid checksum, but one digit too many for Germany (22)
        ({**ACCOUNT, "iban": "DE813704004405320130000"}, "iban", "wrong length"),
        # valid checksum, but Pakistan isn't in SEPA: no GiroCode possible
        ({**ACCOUNT, "iban": "PK36SCBL0000001123456702"}, "iban", "SEPA"),
        ({**ACCOUNT, "account_holder": "李明"}, "account_holder", "Latin letters"),
        ({**ACCOUNT, "account_holder": "🏖️ 123"}, "account_holder", "Latin letters"),
        ({**ACCOUNT, "iban": "not an iban"}, "iban", None),
        ({**ACCOUNT, "iban": 89370400440532013000}, "iban", None),
        ({**ACCOUNT, "iban": ""}, "iban", None),
        ({k: v for k, v in ACCOUNT.items() if k != "iban"}, "iban", None),
        ({**ACCOUNT, "account_holder": ""}, "account_holder", None),
        ({**ACCOUNT, "account_holder": "  "}, "account_holder", None),
        ({**ACCOUNT, "account_holder": "x" * 71}, "account_holder", None),
        ({**ACCOUNT, "account_holder": "Sara\nMüller"}, "account_holder", None),
        ({**ACCOUNT, "account_holder": None}, "account_holder", None),
        ({**ACCOUNT, "bic": "COBA"}, "bic", None),
        ({**ACCOUNT, "bic": "COBADEFF1"}, "bic", None),
        ({**ACCOUNT, "user_id": "someone-else"}, "user_id", None),
    ],
)
def test_bad_bank_accounts_are_rejected(client, body, field, message):
    response = put(client, SARA, body)
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert list(error["fields"]) == [field]
    if message:
        assert message in error["fields"][field]
    assert me(client, SARA)["bank_account"] is None


def test_the_holder_name_with_no_latin_letters_gets_a_clear_message(client):
    response = put(client, SARA, {**ACCOUNT, "account_holder": "李明"})
    assert response.json()["error"]["fields"]["account_holder"] == (
        "Please type your name in Latin letters, as on your bank card."
    )


def test_the_holder_name_is_saved_as_typed(client):
    # Only the GiroCode gets the bank-safe form; the saved name stays as typed.
    response = put(client, SARA, {**ACCOUNT, "account_holder": "Łukasz Żółć 🏖️"})
    assert response.status_code == 200
    assert me(client, SARA)["bank_account"]["account_holder"] == "Łukasz Żółć 🏖️"


@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_need_a_login(client, headers):
    assert client.put("/me/bank-account", json=ACCOUNT, headers=headers).status_code == 401
    assert client.delete("/me/bank-account", headers=headers).status_code == 401
