"""Supabase Auth access tokens (docs/api.md, "Auth").

The signature is checked against the project's public keys (JWKS), plus issuer,
audience and expiry, so the backend needs no Supabase secret. Only asymmetric keys
(ES256, RS256) are accepted; HS256 tokens from the legacy shared secret are refused.
Nothing here logs tokens or emails.
"""

import json
import logging
import re
import threading
import time
import urllib.request
import uuid
from collections.abc import Callable
from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import get_session
from app.errors import ApiError, not_authenticated
from app.models import User
from app.settings import settings

logger = logging.getLogger(__name__)

ALGORITHMS = {"ES256", "RS256"}
JWKS_MAX_AGE = 600  # seconds; Supabase: don't cache the key set longer than 10 minutes
REFETCH_AFTER = 30  # seconds between fetches; an unknown kid in between gets 503
CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")  # Postgres can't store NUL
LEEWAY = 30  # seconds of clock difference allowed for exp and iat


class KeysUnavailable(Exception):
    """We have no usable signing keys: Supabase unreachable or not set up for JWKS."""


def issuer() -> str:
    if not settings.supabase_url:
        raise RuntimeError("SUPABASE_URL is not set")
    return settings.supabase_url.rstrip("/") + "/auth/v1"


def fetch_supabase_jwks() -> dict:
    with urllib.request.urlopen(issuer() + "/.well-known/jwks.json", timeout=5) as response:
        return json.load(response)


class JwksCache:
    """The project's public keys by kid, fetched again when stale or a kid is unknown.

    A failed, empty or malformed fetch keeps the keys we have (an outage must not log
    everyone out) and is tried again after REFETCH_AFTER. Only one request fetches;
    the others keep using the cached keys, or get 503 while nothing is cached yet.
    """

    def __init__(self, fetch: Callable[[], dict], clock: Callable[[], float] = time.monotonic):
        self._fetch, self._clock = fetch, clock
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._next_try = float("-inf")
        self._lock = threading.Lock()

    def key(self, kid: str) -> jwt.PyJWK | None:
        """The key for kid, or None if unknown. Raises KeysUnavailable if we have none."""
        with self._lock:
            now = self._clock()
            stale = self._fetched_at is None or now - self._fetched_at > JWKS_MAX_AGE
            unknown = kid not in self._keys
            if not (stale or unknown):
                return self._keys[kid]
            if now < self._next_try:  # another request is fetching, or one just did
                if unknown:  # maybe a new key (rotation): retryable 503, not a logout
                    raise KeysUnavailable()
                return self._get(kid)
            self._next_try = now + REFETCH_AFTER  # other requests won't fetch meanwhile
        keys = self._load()  # outside the lock, so a slow fetch never blocks the others
        with self._lock:
            if keys:
                self._keys, self._fetched_at = keys, now
            return self._get(kid)

    def _get(self, kid: str) -> jwt.PyJWK | None:
        if not self._keys:
            raise KeysUnavailable()
        return self._keys.get(kid)

    def _load(self) -> dict[str, jwt.PyJWK]:
        """Usable keys from one fetch; {} on any error, so the cached keys stay."""
        try:
            raw_keys = self._fetch()["keys"]
            keys = {}
            for raw in raw_keys if isinstance(raw_keys, list) else []:
                try:
                    key = jwt.PyJWK(raw)
                except Exception:
                    continue  # malformed, or a key type or algorithm we can't use
                if key.key_id and key.algorithm_name in ALGORITHMS:
                    keys[key.key_id] = key
            return keys
        except Exception:  # network, timeout, bad JSON: keep the old keys
            logger.warning("Could not fetch the Supabase signing keys")
            return {}


_jwks = JwksCache(fetch_supabase_jwks)


def get_jwks() -> JwksCache:
    return _jwks


def claims_from_token(token: str, jwks: JwksCache) -> dict:
    """Verified claims of a signed-in (not anonymous) user, else 401."""
    try:
        kid = jwt.get_unverified_header(token).get("kid")
        key = jwks.key(kid) if isinstance(kid, str) else None
        if key is None:
            raise not_authenticated()
        claims = jwt.decode(
            token,
            key.key,
            algorithms=[key.algorithm_name],
            audience="authenticated",
            leeway=LEEWAY,
            issuer=issuer(),
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
        uuid.UUID(claims["sub"])
    except KeysUnavailable:
        raise ApiError(
            503, "service_unavailable", "Login is unavailable, try again soon."
        ) from None
    except (jwt.PyJWTError, ValueError, TypeError):
        raise not_authenticated() from None
    if claims.get("role") != "authenticated" or claims.get("is_anonymous") is not False:
        raise not_authenticated()
    return claims


def _name(claims: dict) -> str:
    metadata = claims.get("user_metadata")
    name = metadata.get("name") if isinstance(metadata, dict) else None
    name = CONTROL_CHARS.sub("", name).strip()[:50].strip() if isinstance(name, str) else ""
    return name or "Quittie user"


def _email(claims: dict) -> str | None:
    email = claims.get("email")
    ok = isinstance(email, str) and 0 < len(email) <= 320 and not CONTROL_CHARS.search(email)
    return email if ok else None


def user_for_claims(session: Session, claims: dict) -> User:
    """The token's user, created on first use. Safe when two requests race.

    Supabase owns the email: a changed one in the token is copied over.
    """
    user_id = uuid.UUID(claims["sub"])
    user = session.get(User, user_id)
    if user is None:
        values = {"id": user_id, "email": _email(claims), "name": _name(claims)}
        session.execute(insert(User).values(**values).on_conflict_do_nothing(index_elements=["id"]))
        session.commit()
        user = session.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise not_authenticated()
    if (email := _email(claims)) and email != user.email:
        user.email = email
        session.commit()
    return user


def current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
    session: Annotated[Session, Depends(get_session)],
    jwks: Annotated[JwksCache, Depends(get_jwks)],
) -> User:
    if credentials is None:
        raise not_authenticated()
    return user_for_claims(session, claims_from_token(credentials.credentials, jwks))
