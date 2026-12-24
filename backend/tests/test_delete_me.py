"""DELETE /me (docs/api.md, "Profile") and the Supabase admin call it makes."""

import functools
import json
import logging
import threading
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import event, select

from app.auth import current_user
from app.auth import current_user as real_current_user
from app.db import SessionLocal, engine
from app.main import app
from app.models import BankAccount, User
from app.settings import Settings, settings
from app.supabase_admin import SupabaseAdmin, SupabaseUnavailable, get_supabase_admin
from tests.test_expenses import (
    balances,
    created,
    equal,
    exact,
    real_client,
    remove_users_and_their_groups,
    setup_group,
)
from tests.test_settlements import pay, recorded
from tests.tokens import bearer, token

IBAN = "DE89370400440532013000"  # documentation example, not a real account
SECRET = "sb_secret_test_only_" + "x" * 20
CONFIRM = {"confirm": "DELETE"}


class FakeSupabase:
    """Stands in for the Supabase admin API in endpoint tests."""

    def __init__(self, outcome="deleted"):
        self.outcome, self.calls = outcome, []

    def delete_user(self, user_id: uuid.UUID) -> None:
        self.calls.append(user_id)
        if self.outcome == "down":
            raise SupabaseUnavailable()


@pytest.fixture
def supabase():
    fake = FakeSupabase()
    app.dependency_overrides[get_supabase_admin] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_supabase_admin, None)


def delete_me(client, tok, body=CONFIRM):
    return client.request("DELETE", "/me", json=body, headers=bearer(tok))


def everything_about(client, tok, gid) -> dict:
    return {
        "balances": client.get(f"/groups/{gid}/balances", headers=bearer(tok)).json(),
        "transfers": client.get(f"/groups/{gid}/transfers", headers=bearer(tok)).json(),
        "expenses": client.get(f"/groups/{gid}/expenses", headers=bearer(tok)).json(),
        "settlements": client.get(f"/groups/{gid}/settlements", headers=bearer(tok)).json(),
    }


def deleted_in(data, sara: uuid.UUID) -> dict:
    """The same data with Sara shown as "Deleted user"."""
    text = json.dumps(data).replace(
        f'{{"id": "{sara}", "name": "Sara"}}',
        f'{{"id": "{sara}", "name": "Deleted user", "deleted": true}}',
    )
    return json.loads(text)


def test_delete_me_removes_personal_data_and_keeps_the_money(client, db, supabase):
    sara_tok, jonas_tok = (
        token(user_metadata={"name": "Sara"}),
        token(user_metadata={"name": "Jonas"}),
    )
    gid, (sara, jonas) = setup_group(client, db, sara_tok, jonas_tok)
    client.patch("/me", json={"paypal_me": "saramueller"}, headers=bearer(sara_tok))
    account = {"account_holder": "Sara Müller", "iban": IBAN, "bic": None}
    client.put("/me/bank-account", json=account, headers=bearer(sara_tok))
    created(client, sara_tok, gid, exact(sara, {jonas: 4250}))
    created(client, jonas_tok, gid, equal(jonas, [sara, jonas], 1001))
    recorded(client, jonas_tok, gid, pay(jonas, sara, 1000))
    before = everything_about(client, jonas_tok, gid)
    money_before = balances(client, jonas_tok, gid)

    response = delete_me(client, sara_tok)
    assert response.status_code == 204
    assert response.content == b""
    assert supabase.calls == [sara]

    row = db.get(User, sara)
    db.refresh(row)
    assert (row.name, row.email, row.paypal_me) == ("Deleted user", None, None)
    assert row.deleted_at is not None
    assert db.get(BankAccount, sara) is None
    assert client.get("/me", headers=bearer(sara_tok)).status_code == 401

    after = everything_about(client, jonas_tok, gid)
    # Members are listed by name, so "Deleted user" may move up; compare by id.
    for data in (before, after):
        data["balances"]["items"].sort(key=lambda i: i["user"]["id"])
    assert after == deleted_in(before, sara)
    assert balances(client, jonas_tok, gid) == money_before  # sums to 0 (checked inside)


@pytest.mark.parametrize("body", [{}, {"confirm": "delete"}, {"confirm": "yes"}, None])
def test_needs_the_word_delete(client, supabase, body):
    tok = token()
    response = client.request("DELETE", "/me", json=body, headers=bearer(tok))
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == ["confirm"]
    assert supabase.calls == []
    assert client.get("/me", headers=bearer(tok)).status_code == 200


def test_supabase_down_changes_nothing_and_is_503(client, db, supabase):
    supabase.outcome = "down"
    tok = token()
    client.patch("/me", json={"paypal_me": "saramueller"}, headers=bearer(tok))
    response = delete_me(client, tok)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"
    me = client.get("/me", headers=bearer(tok))
    assert me.status_code == 200
    assert (me.json()["name"], me.json()["paypal_me"]) == ("Sara", "saramueller")


def test_without_a_secret_key_only_delete_me_is_503(client, monkeypatch):
    monkeypatch.setattr(settings, "supabase_secret_key", SecretStr(""))
    tok = token()
    assert client.get("/me", headers=bearer(tok)).status_code == 200
    response = delete_me(client, tok)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"
    assert client.get("/me", headers=bearer(tok)).status_code == 200


def test_secret_key_setting_is_empty_by_default_and_never_printed(monkeypatch):
    monkeypatch.delenv("SUPABASE_SECRET_KEY", raising=False)
    assert Settings(_env_file=None).supabase_secret_key.get_secret_value() == ""
    monkeypatch.setenv("SUPABASE_SECRET_KEY", SECRET)
    configured = Settings(_env_file=None)
    assert configured.supabase_secret_key.get_secret_value() == SECRET
    assert SECRET not in repr(configured) and SECRET not in str(configured)


@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_needs_a_login(client, supabase, headers):
    assert client.request("DELETE", "/me", json=CONFIRM, headers=headers).status_code == 401
    assert supabase.calls == []


def test_a_retry_works_when_our_commit_failed_after_supabase_deleted(migrated, monkeypatch):
    sub = uuid.uuid4()
    tok = token(sub=str(sub))
    client = real_client(monkeypatch)
    gone_there = FakeSupabase()
    app.dependency_overrides[get_supabase_admin] = lambda: gone_there

    def fail_user_update(conn, cursor, statement, *args):
        if statement.lstrip().upper().startswith("UPDATE USERS"):
            raise RuntimeError("database hiccup")

    try:
        client.patch("/me", json={"paypal_me": "saramueller"}, headers=bearer(tok))
        event.listen(engine, "before_cursor_execute", fail_user_update)
        try:
            assert delete_me(client, tok).status_code == 500
        finally:
            event.remove(engine, "before_cursor_execute", fail_user_update)
        with SessionLocal() as session:  # our side is unchanged
            assert session.get(User, sub).paypal_me == "saramueller"

        # Supabase now answers "no such user": the retry goes on and finishes.
        assert delete_me(client, tok).status_code == 204
        assert gone_there.calls == [sub, sub]
        with SessionLocal() as session:
            user = session.get(User, sub)
            assert (user.name, user.paypal_me, user.email) == ("Deleted user", None, None)
    finally:
        remove_users_and_their_groups(sub)


# --- the real admin client, against a local fake Supabase -------------------------------


class FakeSupabaseServer:
    """A local HTTP server answering like Supabase's DELETE /auth/v1/admin/users/{id}."""

    def __init__(self, status=200, body=b"{}"):
        self.status, self.body, self.requests = status, body, []
        server = self

        class Handler(BaseHTTPRequestHandler):
            def do_DELETE(self):  # noqa: N802 (the http.server name)
                length = int(self.headers.get("Content-Length") or 0)
                server.requests.append(
                    {
                        "path": self.path,
                        "headers": self.headers,  # case-insensitive, like HTTP
                        "body": self.rfile.read(length),
                    }
                )
                self.send_response(server.status)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(server.body)

            def log_message(self, *args):
                pass

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


@pytest.fixture
def server():
    fake = FakeSupabaseServer()
    yield fake
    fake.close()


def test_admin_client_sends_the_documented_request(server):
    user = uuid.uuid4()
    SupabaseAdmin(server.url + "/", SECRET).delete_user(user)
    (request,) = server.requests
    assert request["path"] == f"/auth/v1/admin/users/{user}"
    assert request["headers"]["apikey"] == SECRET
    assert request["headers"]["Authorization"] == f"Bearer {SECRET}"
    assert json.loads(request["body"]) == {"should_soft_delete": False}  # a hard delete


def test_admin_client_treats_user_not_found_as_done(server):
    server.status, server.body = (
        404,
        b'{"code":404,"error_code":"user_not_found","msg":"User not found"}',
    )
    SupabaseAdmin(server.url, SECRET).delete_user(uuid.uuid4())  # no error


@pytest.mark.parametrize(
    ("status", "body"),
    [
        (500, b"{}"),
        (401, b'{"message":"Invalid API key"}'),
        (403, b"{}"),
        (404, b'{"message":"no Route matched with those values"}'),  # wrong URL, not "gone"
        (404, b"not json"),
    ],
)
def test_admin_client_failures_are_unavailable_and_never_show_the_key(server, caplog, status, body):
    caplog.set_level(logging.DEBUG)
    server.status, server.body = status, body
    with pytest.raises(SupabaseUnavailable) as error:
        SupabaseAdmin(server.url, SECRET).delete_user(uuid.uuid4())
    assert SECRET not in repr(error.value) and SECRET not in str(error.value)
    assert SECRET not in caplog.text


def test_admin_client_unreachable_or_unconfigured_is_unavailable(caplog):
    caplog.set_level(logging.DEBUG)
    for admin in (
        SupabaseAdmin("http://127.0.0.1:9", SECRET),  # nothing listens there
        SupabaseAdmin("", SECRET),
        SupabaseAdmin("https://example.supabase.co", ""),
    ):
        with pytest.raises(SupabaseUnavailable):
            admin.delete_user(uuid.uuid4())
    assert SECRET not in caplog.text


def test_user_rows_after_delete_satisfy_the_database_rule(client, db, supabase):
    tok = token()
    delete_me(client, tok)
    rows = db.execute(
        select(User.name, User.email, User.paypal_me).where(User.deleted_at.is_not(None))
    )
    assert all(r == ("Deleted user", None, None) for r in rows)


def test_a_bank_account_saved_while_the_account_is_deleted_is_refused(migrated, monkeypatch):
    """PUT /me/bank-account logs in, then DELETE /me commits, then PUT goes on."""
    sub = uuid.uuid4()
    tok = token(sub=str(sub))
    client = real_client(monkeypatch)
    app.dependency_overrides[get_supabase_admin] = lambda: FakeSupabase()
    deleting = TestClient(app)

    @functools.wraps(real_current_user)  # same dependencies as the real one
    def log_in_then_get_deleted(*args, **kwargs):
        user = real_current_user(*args, **kwargs)
        if not getattr(log_in_then_get_deleted, "done", False):
            log_in_then_get_deleted.done = True
            assert delete_me(deleting, tok).status_code == 204
        return user

    try:
        client.get("/me", headers=bearer(tok))
        app.dependency_overrides[current_user] = log_in_then_get_deleted
        account = {"account_holder": "Sara Müller", "iban": IBAN, "bic": None}
        response = client.put("/me/bank-account", json=account, headers=bearer(tok))
        assert response.status_code == 401
        with SessionLocal() as session:
            assert session.get(BankAccount, sub) is None
            assert session.get(User, sub).deleted_at is not None
    finally:
        remove_users_and_their_groups(sub)


class RawServer:
    """Answers every request with the given raw bytes, then closes the connection."""

    def __init__(self, raw: bytes):
        import socketserver

        class Handler(socketserver.BaseRequestHandler):
            def handle(self):
                self.request.recv(65536)
                self.request.sendall(raw)

        self.server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


@pytest.mark.parametrize(
    "raw",
    [
        b"garbage\r\n\r\n",  # BadStatusLine
        b'HTTP/1.1 404 Not Found\r\nContent-Length: 500\r\n\r\n{"error_code"',  # cut off
        b"",  # closed without an answer
    ],
)
def test_broken_supabase_answers_are_unavailable_not_500(raw):
    server = RawServer(raw)
    try:
        with pytest.raises(SupabaseUnavailable):
            SupabaseAdmin(server.url, SECRET).delete_user(uuid.uuid4())
    finally:
        server.close()
