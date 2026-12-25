"""Sentry gets no names, emails, IBANs, tokens, request bodies or invite links.

A fake transport records the exact bytes the Sentry SDK would send. A request that
carries personal data everywhere (token, invite link, query string, cookie, body,
a log line, a local variable, the exception message) ends in a 500; the test checks
that an event was sent and that none of the data is in it.
"""

import json
import logging

import pytest
import sentry_sdk
from sentry_sdk.transport import Transport

from app.db import get_session
from app.main import app as fastapi_app
from app.monitoring import capture_error, init_sentry, scrub_event
from tests.tokens import bearer, token

EMAIL = "zelda.private.person@example.org"
NAME = "Zelda Quittietestperson"
IBAN = "DE89370400440532013000"
PAYPAL = "zeldaquittiepaypal"
INVITE = "inviteTokenQuittieSecret123"
QUERY = "querysecretquittie"
COOKIE = "cookiesecretquittie"
DSN = "https://publickey@sentry.example.invalid/1"


class RecordingTransport(Transport):
    def __init__(self, options=None):
        super().__init__(options)
        self.sent: list[bytes] = []

    def capture_envelope(self, envelope) -> None:
        self.sent.append(envelope.serialize())

    def flush(self, *args, **kwargs) -> None:
        pass

    def kill(self) -> None:
        pass


@pytest.fixture
def sentry():
    transport = RecordingTransport()
    assert init_sentry(DSN, "test", transport=transport)
    yield transport
    sentry_sdk.get_client().close()
    sentry_sdk.get_global_scope().set_client(None)


def test_off_without_dsn():
    assert init_sentry("", "test") is False
    assert not sentry_sdk.get_client().is_active()
    capture_error(RuntimeError("nothing happens"))  # no error when off


def test_unhandled_error_is_sent_without_personal_data(client, sentry, caplog):
    caplog.set_level(logging.DEBUG)
    tok = token(email=EMAIL, user_metadata={"name": NAME})

    def broken_session():
        iban = IBAN  # a local variable: frame variables must not be sent  # noqa: F841
        logging.getLogger("app").error("about to fail for %s %s", EMAIL, PAYPAL)
        try:
            raise ValueError(f"inner {EMAIL} {IBAN}")
        except ValueError as inner:
            raise RuntimeError(f"row ({EMAIL}, {NAME}, {IBAN}, {PAYPAL})") from inner

    fastapi_app.dependency_overrides[get_session] = broken_session
    client.cookies.set("session", COOKIE)
    response = client.post(
        f"/invites/{INVITE}/accept?email={QUERY}",
        headers={**bearer(tok), "X-Name": NAME},
        json={"iban": IBAN, "account_holder": NAME, "paypal_me": PAYPAL},
    )
    sentry_sdk.flush()

    assert response.status_code == 500
    sent = b"".join(sentry.sent).decode("utf-8")
    assert "RuntimeError" in sent and "ValueError" in sent  # the error did reach Sentry
    for secret in (EMAIL, NAME, "Quittietestperson", IBAN, PAYPAL, INVITE, QUERY, COOKIE, tok):
        assert secret not in sent, "personal data was sent to Sentry"
    assert tok.split(".")[1] not in sent  # not even part of the token
    assert "abs_path" not in sent  # full file paths hold the home folder (a user name)
    assert "/invites/***/accept" in sent  # path kept, token hidden


def test_scrub_event_keeps_only_the_allowlist():
    event = {
        "event_id": "abc",
        "level": "error",
        "environment": "test",
        "message": EMAIL,
        "logentry": {"message": EMAIL},
        "user": {"email": EMAIL, "ip_address": "1.2.3.4"},
        "tags": {"name": NAME},
        "extra": {"iban": IBAN},
        "breadcrumbs": {"values": [{"message": PAYPAL}]},
        "server_name": "host",
        "contexts": {"runtime": {"name": "CPython", "version": "3.12"}, "trace": {"x": EMAIL}},
        "transaction": f"/invites/{INVITE}",
        "request": {
            "method": "POST",
            "url": f"https://api.example.org/invites/{INVITE}/accept?email={QUERY}#{QUERY}",
            "query_string": f"email={QUERY}",
            "headers": {"Authorization": "Bearer x", "Cookie": COOKIE},
            "cookies": {"s": COOKIE},
            "data": {"iban": IBAN},
            "env": {"REMOTE_ADDR": "1.2.3.4"},
        },
        "exception": {
            "values": [
                {
                    "type": "RuntimeError",
                    "value": f"row {EMAIL}",
                    "mechanism": {"type": "generic", "handled": True, "data": {"x": IBAN}},
                    "stacktrace": {
                        "frames": [
                            {
                                "function": "f",
                                "lineno": 3,
                                "abs_path": "/home/zelda/app.py",
                                "vars": {"iban": IBAN},
                                "in_app": True,
                            }
                        ]
                    },
                }
            ]
        },
    }

    clean = scrub_event(event)

    text = json.dumps(clean)
    for secret in (EMAIL, NAME, IBAN, PAYPAL, INVITE, QUERY, COOKIE, "1.2.3.4", "Bearer", "zelda"):
        assert secret not in text
    assert clean["request"] == {"method": "POST", "url": "/invites/***/accept"}
    assert clean["transaction"] == "/invites/***"
    assert clean["exception"]["values"][0]["type"] == "RuntimeError"
    assert clean["exception"]["values"][0]["stacktrace"]["frames"] == [
        {"function": "f", "lineno": 3, "in_app": True}
    ]
    assert clean["contexts"] == {"runtime": {"name": "CPython", "version": "3.12"}}
