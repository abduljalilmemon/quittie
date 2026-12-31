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
from datetime import UTC, datetime
from typing import Annotated

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import get_session
from app.errors import ApiError, not_authenticated
from app.models import User
from app.rate_limit import WRITES, check
from app.settings import settings

logger = logging.getLogger(__name__)

ALGORITHMS = {"ES256", "RS256"}
JWKS_MAX_AGE = 600  # seconds; Supabase: don't cache the key set longer than 10 minutes
REFETCH_AFTER = 30  # seconds; an unknown kid fetches the keys again at most this often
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

    An unknown kid is 401. Supabase publishes a new key as a standby key at least
    20 minutes before it signs tokens, and we refetch at least every 10 minutes, so
    a valid token's key is always cached; an unknown kid is revoked or junk.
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
            age = None if self._fetched_at is None else now - self._fetched_at
            stale = age is None or age > JWKS_MAX_AGE
            due = stale or (kid not in self._keys and age > REFETCH_AFTER)
            if now < self._next_try or not due:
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

    Supabase owns the email: a changed one is copied over, but only from a token
    issued after the one it was last taken from, so an older token still in use
    on another device can't bring the old email back.
    """
    user_id = uuid.UUID(claims["sub"])
    issued = datetime.fromtimestamp(claims["iat"], UTC)
    user = session.get(User, user_id)
    if user is None:
        values = {
            "id": user_id,
            "email": _email(claims),
            "email_synced_at": issued,
            "name": _name(claims),
        }
        session.execute(insert(User).values(**values).on_conflict_do_nothing(index_elements=["id"]))
        session.commit()
        user = session.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise not_authenticated()
    if (email := _email(claims)) and email != user.email:
        # One conditional UPDATE, so the database decides which token is newer even
        # when two requests read the row at the same time.
        changed = session.execute(
            update(User)
            .where(User.id == user_id, User.deleted_at.is_(None))
            .where(or_(User.email_synced_at.is_(None), User.email_synced_at < issued))
            .values(email=email, email_synced_at=issued)
            .execution_options(synchronize_session=False)
        )
        session.commit()
        if changed.rowcount:
            session.refresh(user)
    return user


def lock_live_user(session: Session, user: User) -> None:
    """Before changing the user's own data: lock their row, 401 if deleted meanwhile.

    DELETE /me takes the same lock, so a save that logged in just before the account
    was deleted can't write personal data back afterwards.
    """
    live = session.scalar(
        select(User.id).where(User.id == user.id, User.deleted_at.is_(None)).with_for_update()
    )
    if live is None:
        raise not_authenticated()


# Reading is never limited. DELETE /me isn't either: leaving must always work.
UNLIMITED_METHODS = {"GET", "HEAD", "OPTIONS"}


def current_user(
    request: Request,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
    session: Annotated[Session, Depends(get_session)],
    jwks: Annotated[JwksCache, Depends(get_jwks)],
) -> User:
    if credentials is None:
        raise not_authenticated()
    user = user_for_claims(session, claims_from_token(credentials.credentials, jwks))
    leaving = request.method == "DELETE" and request.url.path == "/me"
    if request.method not in UNLIMITED_METHODS and not leaving:
        check(WRITES, str(user.id))  # by user, never by IP: students share campus Wi-Fi
    return user
