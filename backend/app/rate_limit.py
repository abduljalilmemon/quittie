"""Rate limits, counted in this process's memory (issue #34, docs/api.md "Errors").

Logged-in requests are counted by user id, never by IP address: many students share
one campus Wi-Fi address. The public invite preview has no user, and Render's docs
don't say which forwarded header holds a client address that can't be faked, so it
has one limit for everyone together. Nothing here logs a key.

The counters live in one app process: with several processes each counts on its own.
"""

import math
import threading
import time
from collections import OrderedDict
from collections.abc import Callable
from typing import Annotated

from fastapi import Depends

from app.errors import ApiError
from app.models import User
from app.settings import settings

EVERYONE = "everyone"


class RateLimiter:
    """At most `limit` hits per key in each fixed window of `window` seconds.

    Holds at most `max_keys` keys. Entries are kept in the order their window
    started, so the expired ones are at the front and are removed first; if all are
    still running, the oldest goes (its count starts again, which only lets a little
    more through). Thread-safe.
    """

    def __init__(
        self,
        limit: int,
        window: float,
        max_keys: int = 10_000,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.limit, self.window, self.max_keys, self._clock = limit, window, max_keys, clock
        self._entries: OrderedDict[str, tuple[float, int]] = OrderedDict()  # start, count
        self._lock = threading.Lock()

    def hit(self, key: str) -> int | None:
        """Count one hit. None if allowed, else the whole seconds until it is again."""
        with self._lock:
            now = self._clock()
            entry = self._entries.get(key)
            if entry is None or now - entry[0] >= self.window:
                if entry is None:
                    self._make_room(now)
                self._entries[key] = (now, 1)
                self._entries.move_to_end(key)
                return None
            start, count = entry
            if count >= self.limit:
                return max(1, math.ceil(start + self.window - now))
            self._entries[key] = (start, count + 1)
            return None

    def _make_room(self, now: float) -> None:
        while self._entries:
            start, _ = next(iter(self._entries.values()))
            if now - start < self.window:
                break
            self._entries.popitem(last=False)
        while len(self._entries) >= self.max_keys:
            self._entries.popitem(last=False)

    def reset(self) -> None:
        with self._lock:
            self._entries.clear()

    def keys(self) -> list[str]:
        with self._lock:
            return list(self._entries)

    def __len__(self) -> int:
        with self._lock:
            return len(self._entries)


WRITES = RateLimiter(60, 60)  # per user: POST, PUT, PATCH, DELETE (not DELETE /me)
INVITES = RateLimiter(20, 3600)  # per user: new invite links
BANK_ACCOUNT = RateLimiter(10, 3600)  # per user: saving a bank account
INVITE_PREVIEW = RateLimiter(300, 60)  # everyone together: GET /invites/{token}
ALL = (WRITES, INVITES, BANK_ACCOUNT, INVITE_PREVIEW)


def reset_all() -> None:
    for limiter in ALL:
        limiter.reset()


def _wait_text(seconds: int) -> str:
    if seconds <= 90:
        return f"{seconds} seconds"
    return f"{math.ceil(seconds / 60)} minutes"


def check(limiter: RateLimiter, key: str) -> None:
    """429 with Retry-After if this key is over the limit."""
    if not settings.rate_limits:
        return
    retry = limiter.hit(key)
    if retry is not None:
        raise ApiError(
            429,
            "rate_limited",
            f"Too many requests. Try again in {_wait_text(retry)}.",
            {"Retry-After": str(retry)},
        )


def limited_by(limiter: RateLimiter) -> Callable[..., User]:
    """A dependency: the logged-in user, counted on `limiter` before the body is checked."""
    from app.auth import current_user  # here: app.auth imports this module

    def dependency(user: Annotated[User, Depends(current_user)]) -> User:
        check(limiter, str(user.id))
        return user

    return dependency
