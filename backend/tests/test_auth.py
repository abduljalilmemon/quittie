"""Supabase access tokens, user creation, the error format and /me (docs/api.md)."""

import json
import logging
import threading
import time
import uuid
from datetime import UTC, datetime

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, text
from sqlalchemy.exc import DBAPIError

from app.auth import JwksCache, KeysUnavailable, get_jwks, user_for_claims
from app.db import SessionLocal, get_session
from app.errors import install_error_handlers
from app.main import app
from app.models import User
from app.settings import settings

ISSUER = "https://test.supabase.co/auth/v1"
KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def jwk_set(*keys_and_kids) -> dict:
    keys = []
    for key, kid in keys_and_kids:
        jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(key.public_key()))
        keys.append({**jwk, "kid": kid, "alg": "ES256", "use": "sig"})
    return {"keys": keys}


def token(key=KEY, kid="k1", alg="ES256", **claims) -> str:
    now = int(time.time())
    payload = {
        "sub": claims.pop("sub", str(uuid.uuid4())),
        "iss": ISSUER,
        "aud": "authenticated",
        "role": "authenticated",
        "email": "sara@example.com",
        "is_anonymous": False,
        "user_metadata": {"name": "Sara"},
        "iat": now,
        "exp": now + 3600,
        **claims,
    }
    headers = {"kid": kid} if kid else {}
    return jwt.encode(payload, key, algorithm=alg, headers=headers)


@pytest.fixture
def client(db, monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks
    app.dependency_overrides[get_session] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()


def get_me(client, tok):
    return client.get("/me", headers={"Authorization": f"Bearer {tok}"})


def test_valid_token_creates_the_user(client, db):
    sub = str(uuid.uuid4())
    response = get_me(client, token(sub=sub))
    assert response.status_code == 200
    assert response.json() == {
        "id": sub,
        "name": "Sara",
        "email": "sara@example.com",
        "paypal_me": None,
    }
    assert response.headers["cache-control"] == "no-store"
    assert db.get(User, uuid.UUID(sub)).name == "Sara"


@pytest.mark.parametrize(
    "bad_token",
    [
        token(exp=int(time.time()) - 120),  # expired (beyond the 30 s leeway)
        token(iss="https://other.supabase.co/auth/v1"),  # wrong issuer
        token(aud="anon"),  # wrong audience
        token(key=OTHER_KEY),  # signed with another key, same kid
        token(kid="unknown"),  # key not in the project's key set
        token(kid=None),  # no kid in the header
        token(is_anonymous=True),  # anonymous sign-in has no email
        token(sub="not-a-uuid"),
        jwt.encode({"sub": str(uuid.uuid4()), "aud": "authenticated"}, "secret" * 6),  # HS256
        "not.a.token",
    ],
)
def test_bad_token_is_rejected(client, bad_token):
    response = get_me(client, bad_token)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"
    assert response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Basic abc"}])
def test_missing_token_is_rejected(client, headers):
    response = client.get("/me", headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_tokens_and_emails_are_never_logged(client, caplog):
    caplog.set_level(logging.DEBUG)
    bad = token(email="secret.person@example.com", aud="anon")
    get_me(client, bad)
    get_me(client, token(email="secret.person@example.com"))
    assert bad not in caplog.text
    assert "secret.person" not in caplog.text


@pytest.mark.parametrize(
    ("metadata", "expected"),
    [
        ({}, "Quittie user"),
        ({"name": "   "}, "Quittie user"),
        ({"name": 42}, "Quittie user"),
        ({"name": "  " + "x" * 80}, "x" * 50),
    ],
)
def test_name_from_the_token_is_cleaned(client, metadata, expected):
    assert get_me(client, token(user_metadata=metadata)).json()["name"] == expected


def test_deleted_user_gets_401_and_is_not_created_again(client, db):
    sub = uuid.uuid4()
    db.add(User(id=sub, name="Deleted user", deleted_at=datetime.now(UTC)))
    db.flush()
    assert get_me(client, token(sub=str(sub))).status_code == 401
    gone = db.get(User, sub)
    assert gone.deleted_at is not None and gone.email is None


def test_two_first_requests_at_once_create_one_user(migrated, monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    sub = uuid.uuid4()
    claims = {"sub": str(sub), "iat": int(time.time()), "email": "sara@example.com"}
    start, results = threading.Barrier(2), []

    def first_request():
        with SessionLocal() as session:
            real_get, looked = session.get, []

            def get(*args, **kwargs):
                looked.append(1)
                if len(looked) == 1:  # both threads look, find nothing, then both insert
                    found = real_get(*args, **kwargs)
                    start.wait()
                    return found
                return real_get(*args, **kwargs)

            session.get = get
            results.append(user_for_claims(session, claims).id)

    threads = [threading.Thread(target=first_request) for _ in range(2)]
    try:
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        with SessionLocal() as session:
            assert len(session.scalars(select(User).where(User.id == sub)).all()) == 1
    finally:
        with SessionLocal() as session:
            session.execute(delete(User).where(User.id == sub))
            session.commit()
    assert results == [sub, sub]


def test_patch_me_changes_name_and_paypal(client):
    tok = token()
    response = client.patch(
        "/me",
        json={"name": "  Sara M.  ", "paypal_me": "saramueller"},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Sara M."
    assert response.json()["paypal_me"] == "saramueller"
    response = client.patch(
        "/me", json={"paypal_me": None}, headers={"Authorization": f"Bearer {tok}"}
    )
    assert response.json()["paypal_me"] is None
    assert response.json()["name"] == "Sara M."


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({"name": "   "}, "name"),
        ({"name": None}, "name"),
        ({"name": "x" * 51}, "name"),
        ({"paypal_me": "paypal.me/sara"}, "paypal_me"),
        ({"paypal_me": "x" * 65}, "paypal_me"),
        ({"email": "new@example.com"}, "email"),  # not changeable here
    ],
)
def test_patch_me_rejects_bad_input(client, body, field):
    response = client.patch("/me", json=body, headers={"Authorization": f"Bearer {token()}"})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert field in error["fields"]


def test_unknown_path_uses_the_error_format(client):
    response = client.get("/nope")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_key_set_is_fetched_again_for_an_unknown_kid_but_not_too_often():
    calls = []

    def fetch():
        calls.append(1)
        return jwk_set((KEY, "k1"))

    now = [0.0]
    jwks = JwksCache(fetch=fetch, clock=lambda: now[0])
    assert jwks.key("k1") is not None
    assert jwks.key("new") is None  # just fetched: no refetch yet
    now[0] = 60
    assert jwks.key("new") is None  # unknown kid: one refetch
    now[0] = 61
    assert jwks.key("new") is None  # not again so soon
    assert len(calls) == 2
    now[0] = 700  # older than 10 minutes: fetched again
    assert jwks.key("k1") is not None
    assert len(calls) == 3


def test_token_issued_a_few_seconds_in_the_future_is_accepted(client):
    # The API's clock may be slightly behind Supabase's.
    assert get_me(client, token(iat=int(time.time()) + 5)).status_code == 200


def test_key_set_outage_keeps_the_cached_keys_and_retries_rarely():
    now, calls, down = [0.0], [], [False]

    def fetch():
        calls.append(1)
        if down[0]:
            raise OSError("network down")
        return jwk_set((KEY, "k1"))

    jwks = JwksCache(fetch=fetch, clock=lambda: now[0])
    assert jwks.key("k1") is not None
    down[0], now[0] = True, 700  # stale, and Supabase is down
    assert jwks.key("k1") is not None  # old keys still work
    now[0] = 710
    assert jwks.key("k1") is not None  # no new attempt within 30 s
    assert len(calls) == 2


def test_empty_key_set_does_not_wipe_the_cached_keys():
    now, responses = [0.0], [jwk_set((KEY, "k1")), {"keys": []}]
    jwks = JwksCache(fetch=lambda: responses.pop(0), clock=lambda: now[0])
    assert jwks.key("k1") is not None
    now[0] = 700
    assert jwks.key("k1") is not None


def test_no_keys_at_all_is_a_503_not_a_logout(client):
    def down():
        raise OSError("network down")

    app.dependency_overrides[get_jwks] = lambda: JwksCache(fetch=down)
    response = get_me(client, token())
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"


def test_unexpected_error_is_a_500_without_its_text_in_the_logs(caplog):
    caplog.set_level(logging.DEBUG)
    broken = FastAPI()
    install_error_handlers(broken)

    @broken.get("/boom")
    def boom():
        raise RuntimeError("Failing row contains (secret.person@example.com)")

    response = TestClient(broken).get("/boom")  # would raise if the error escaped
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "secret.person" not in caplog.text


def test_database_errors_hide_their_parameters(migrated):
    with SessionLocal() as session, pytest.raises(DBAPIError) as error:
        session.execute(text("SELECT CAST(:v AS uuid)"), {"v": "secret.person@example.com"})
    assert "secret.person" not in str(error.value).split("[SQL:")[1]


def test_500_keeps_the_cors_headers(client):
    def boom():
        raise RuntimeError("unexpected")

    app.add_api_route("/test-boom", boom)
    try:
        origin = settings.cors_origins[0]
        response = client.get("/test-boom", headers={"Origin": origin})
    finally:
        app.router.routes.pop()
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == origin


def test_requests_use_the_cached_keys_while_one_refreshes_them():
    now, calls = [0.0], []
    refreshing, release = threading.Event(), threading.Event()

    def fetch():
        calls.append(1)
        if len(calls) == 2:  # the refresh is slow
            refreshing.set()
            release.wait(5)
        return jwk_set((KEY, "k1"))

    jwks = JwksCache(fetch=fetch, clock=lambda: now[0])
    jwks.key("k1")
    now[0] = 700  # stale: the next call refreshes
    refresher = threading.Thread(target=jwks.key, args=("k1",))
    refresher.start()
    assert refreshing.wait(5)
    started = time.monotonic()
    assert jwks.key("k1") is not None  # doesn't wait for the slow refresh
    assert time.monotonic() - started < 1
    release.set()
    refresher.join()


@pytest.mark.parametrize("bad", [{"keys": ["x"]}, {"keys": None}, {"keys": [{"kty": 5}]}, []])
def test_malformed_key_set_keeps_the_cached_keys(bad):
    now, responses = [0.0], [jwk_set((KEY, "k1")), bad]
    jwks = JwksCache(fetch=lambda: responses.pop(0), clock=lambda: now[0])
    assert jwks.key("k1") is not None
    now[0] = 700
    assert jwks.key("k1") is not None


def test_control_characters_are_removed_from_the_name_in_the_token(client):
    assert get_me(client, token(user_metadata={"name": "Sa\x00ra\n"})).json()["name"] == "Sara"


def test_patch_me_rejects_control_characters_in_the_name(client):
    response = client.patch(
        "/me", json={"name": "a\x00b"}, headers={"Authorization": f"Bearer {token()}"}
    )
    assert response.status_code == 422
    assert "name" in response.json()["error"]["fields"]


def test_email_change_in_supabase_reaches_the_database(client):
    sub, now = str(uuid.uuid4()), int(time.time())
    get_me(client, token(sub=sub, email="old@example.com", iat=now - 60))
    new = get_me(client, token(sub=sub, email="new@example.com", iat=now))
    assert new.json()["email"] == "new@example.com"


def test_older_token_does_not_bring_the_old_email_back(client):
    sub, now = str(uuid.uuid4()), int(time.time())
    get_me(client, token(sub=sub, email="new@example.com", iat=now))
    laptop = get_me(client, token(sub=sub, email="old@example.com", iat=now - 600))
    assert laptop.json()["email"] == "new@example.com"


def test_first_fetch_does_not_make_other_requests_wait():
    fetching, release = threading.Event(), threading.Event()

    def slow_fetch():
        fetching.set()
        release.wait(5)
        return jwk_set((KEY, "k1"))

    jwks = JwksCache(fetch=slow_fetch)
    first = threading.Thread(target=jwks.key, args=("k1",))
    first.start()
    assert fetching.wait(5)
    started = time.monotonic()
    with pytest.raises(KeysUnavailable):  # 503 right away, no waiting
        jwks.key("k1")
    assert time.monotonic() - started < 1
    release.set()
    first.join()
    assert jwks.key("k1") is not None


def test_app_loggers_stay_enabled_after_migrations(migrated):
    # Otherwise the "never logged" test above could never fail.
    for name in ("app.auth", "app.errors", "app.main"):
        assert not logging.getLogger(name).disabled


def test_stale_read_cannot_bring_the_old_email_back(migrated, monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    sub, now = uuid.uuid4(), int(time.time())
    base = {"sub": str(sub), "user_metadata": {"name": "Sara"}}
    try:
        with SessionLocal() as setup:
            user_for_claims(setup, {**base, "iat": now - 600, "email": "first@example.com"})
        with SessionLocal() as laptop, SessionLocal() as phone:
            stale = laptop.get(User, sub)  # the laptop's request has read the row...
            user_for_claims(phone, {**base, "iat": now, "email": "new@example.com"})
            # ...then writes from a token older than the phone's, newer than the row it read.
            user_for_claims(laptop, {**base, "iat": now - 60, "email": "old@example.com"})
            assert stale.id == sub  # keeps the stale row in the laptop session until here
        with SessionLocal() as check:
            assert check.get(User, sub).email == "new@example.com"
    finally:
        with SessionLocal() as session:
            session.execute(delete(User).where(User.id == sub))
            session.commit()
