"""IBAN, BIC, account holder, PayPal.me name and email never reach a log or an error.

docs/girocode.md section 3 and CLAUDE.md. The test runs every flow that handles them,
including failures, with all loggers at DEBUG, and checks every log line and every
error response. Unusual values make an accidental match impossible.
"""

import logging

import app.bank_account
from app.main import app as fastapi_app
from app.supabase_admin import get_supabase_admin
from tests.test_delete_me import FakeSupabase
from tests.test_expenses import created, exact, setup_group
from tests.tokens import bearer, token


def valid_iban(country: str, bban: str) -> str:
    digits = "".join(str(int(ch, 36)) for ch in bban + country + "00")
    return f"{country}{98 - int(digits) % 97:02d}{bban}"


IBAN = valid_iban("DE", "50010517" + "5407324931")
BAD_IBAN = IBAN[:-1] + ("1" if IBAN[-1] != "1" else "2")  # checksum now wrong
BIC = "QUITDEB1XYZ"
HOLDER = "Zelda Quittietestperson"
PAYPAL = "zeldaquittiepaypal"
EMAIL = "zelda.private.person@example.org"
SECRETS = [IBAN, IBAN[4:], BAD_IBAN, BAD_IBAN[4:], BIC, HOLDER, "Quittietestperson", PAYPAL, EMAIL]


def test_personal_data_never_reaches_logs_or_error_messages(client, db, caplog, monkeypatch):
    for name in (None, "app", "sqlalchemy", "uvicorn", "uvicorn.access", "uvicorn.error"):
        caplog.set_level(logging.DEBUG, logger=name)  # restored after the test
    zelda = token(email=EMAIL, user_metadata={"name": "Zelda"})
    jonas = token(user_metadata={"name": "Jonas"})
    errors = []

    def call(method, url, tok, **kwargs):
        response = client.request(method, url, headers=bearer(tok), **kwargs)
        if response.status_code >= 400:
            errors.append(response.text)
        return response

    gid, (zelda_id, jonas_id) = setup_group(client, db, zelda, jonas)
    call("PATCH", "/me", zelda, json={"paypal_me": PAYPAL})
    call("PATCH", "/me", zelda, json={"paypal_me": PAYPAL + "!"})  # 422
    account = {"account_holder": HOLDER, "iban": IBAN, "bic": BIC}
    call("PUT", "/me/bank-account", zelda, json={**account, "iban": BAD_IBAN})  # 422
    call("PUT", "/me/bank-account", zelda, json={**account, "iban": IBAN[:10]})  # 422
    call("PUT", "/me/bank-account", zelda, json={**account, "bic": BIC + "Q"})  # 422
    call("PUT", "/me/bank-account", zelda, json={**account, "account_holder": HOLDER * 4})  # 422
    assert call("PUT", "/me/bank-account", zelda, json=account).status_code == 200
    call("GET", "/me", zelda)

    created(client, zelda, gid, exact(zelda_id, {jonas_id: 5000}))
    url = f"/groups/{gid}/payment-details"
    assert call("GET", url, jonas, params={"to_user_id": str(zelda_id)}).status_code == 200
    call("GET", url, jonas, params={"to_user_id": str(zelda_id), "amount_cents": 99999})  # 422
    call("GET", url, zelda, params={"to_user_id": str(jonas_id)})  # 403

    def broken(*args, **kwargs):  # like a database error that quotes the row
        raise RuntimeError(f"Failing row contains ({IBAN}, {BIC}, {HOLDER}, {EMAIL}, {PAYPAL})")

    real_save = app.bank_account.save_bank_account
    monkeypatch.setattr(app.bank_account, "save_bank_account", broken)
    assert call("PUT", "/me/bank-account", zelda, json=account).status_code == 500
    monkeypatch.setattr(app.bank_account, "save_bank_account", real_save)

    down = FakeSupabase("down")
    fastapi_app.dependency_overrides[get_supabase_admin] = lambda: down
    assert call("DELETE", "/me", zelda, json={"confirm": "DELETE"}).status_code == 503
    fastapi_app.dependency_overrides[get_supabase_admin] = lambda: FakeSupabase()
    assert call("DELETE", "/me", zelda, json={"confirm": "DELETE"}).status_code == 204

    logged = caplog.text
    assert "Unhandled RuntimeError" in logged  # the 500 above was logged...
    for secret in SECRETS:  # ...but no personal data, anywhere
        assert secret not in logged, secret
        assert all(secret not in e for e in errors), secret
    assert len(errors) >= 8


def test_the_test_values_are_valid_where_they_should_be():
    from app.payments.girocode import GiroCodeError, normalize_bic, normalize_iban

    assert normalize_iban(IBAN) == IBAN
    assert normalize_bic(BIC) == BIC
    try:
        normalize_iban(BAD_IBAN)
    except GiroCodeError:
        pass
    else:
        raise AssertionError("BAD_IBAN should fail its checksum")
