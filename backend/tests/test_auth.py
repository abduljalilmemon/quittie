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
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.auth import JwksCache, get_jwks, user_for_claims
from app.db import SessionLocal, get_session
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
        token(exp=int(time.time()) - 10),  # expired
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
    claims = {"sub": str(sub), "email": "sara@example.com", "user_metadata": {"name": "Sara"}}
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
