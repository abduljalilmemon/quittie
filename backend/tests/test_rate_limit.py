"""Rate limits in memory (issue #34): per user for logged-in writes, one global limit for
the public invite preview. docs/api.md, "Errors"."""

import threading

import pytest

from app import rate_limit
from app.rate_limit import RateLimiter
from app.settings import settings
from tests.test_groups import create_group
from tests.tokens import bearer, token

SARA, JONAS = token(user_metadata={"name": "Sara"}), token(user_metadata={"name": "Jonas"})
ORIGIN = {"Origin": "http://localhost:3000"}
IBAN = "DE89370400440532013000"  # documentation example, not a real account


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


# --- the counter itself ---


def test_the_limit_and_retry_after():
    clock = Clock()
    limiter = RateLimiter(3, 60, clock=clock)
    assert [limiter.hit("a") for _ in range(3)] == [None, None, None]
    clock.now += 20
    assert limiter.hit("a") == 40  # seconds until the window ends
    assert limiter.hit("b") is None  # other keys have their own count
    clock.now += 40
    assert limiter.hit("a") is None  # a new window


def test_retry_after_is_whole_seconds_and_at_least_1():
    clock = Clock()
    limiter = RateLimiter(1, 60, clock=clock)
    limiter.hit("a")
    clock.now += 59.9
    assert limiter.hit("a") == 1
    clock.now -= 59.9
    clock.now += 0.4
    assert limiter.hit("a") == 60


def test_memory_is_bounded_and_old_entries_go_first():
    clock = Clock()
    limiter = RateLimiter(5, 60, max_keys=100, clock=clock)
    for i in range(100):
        limiter.hit(f"old{i}")
    clock.now += 61  # all of those are expired now
    for i in range(50):
        limiter.hit(f"new{i}")
    assert len(limiter) == 50  # expired entries were removed when it got full
    for i in range(1000):
        limiter.hit(f"many{i}")
    assert len(limiter) <= 100


def test_parallel_hits_are_counted_exactly():
    limiter = RateLimiter(1000, 3600)
    allowed = []
    lock = threading.Lock()

    def worker():
        mine = sum(limiter.hit("same") is None for _ in range(200))
        with lock:
            allowed.append(mine)

    threads = [threading.Thread(target=worker) for _ in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sum(allowed) == 1000  # of 4000 hits


def test_reset_clears_every_limiter():
    rate_limit.WRITES.hit("someone")
    rate_limit.reset_all()
    assert len(rate_limit.WRITES) == 0


# --- in the API ---


def patch_name(client, tok, **headers):
    return client.patch("/me", json={"name": "Sara"}, headers={**bearer(tok), **headers})


def test_60_writes_a_minute_per_user_then_429_with_retry_after(client):
    for _ in range(60):
        assert patch_name(client, SARA).status_code == 200
    response = patch_name(client, SARA, **ORIGIN)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"
    assert "Try again" in response.json()["error"]["message"]
    assert 1 <= int(response.headers["retry-after"]) <= 60
    # The browser may read Retry-After (CORS).
    assert "retry-after" in response.headers["access-control-expose-headers"].lower()
    # Counted per user, not per address: Jonas (same address) can still write.
    assert patch_name(client, JONAS).status_code == 200


def test_reading_is_not_limited(client):
    for _ in range(100):
        assert client.get("/me", headers=bearer(SARA)).status_code == 200


def test_deleting_your_account_is_never_blocked_by_the_write_limit(client):
    for _ in range(60):
        patch_name(client, SARA)
    assert patch_name(client, SARA).status_code == 429
    response = client.request("DELETE", "/me", json={"confirm": "DELETE"}, headers=bearer(SARA))
    assert response.status_code != 429  # 503 here: no Supabase key in tests


def test_20_invites_an_hour_per_user(client):
    gid = create_group(client, SARA)["id"]
    for _ in range(20):
        assert client.post(f"/groups/{gid}/invites", headers=bearer(SARA)).status_code == 201
    response = client.post(f"/groups/{gid}/invites", headers=bearer(SARA))
    assert response.status_code == 429
    assert int(response.headers["retry-after"]) > 60  # the hour isn't over


def test_10_bank_account_saves_an_hour_per_user(client):
    body = {"account_holder": "Sara Müller", "iban": IBAN}
    for _ in range(10):
        assert client.put("/me/bank-account", json=body, headers=bearer(SARA)).status_code == 200
    response = client.put("/me/bank-account", json=body, headers=bearer(SARA))
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"


def test_a_mistyped_bank_account_does_not_use_up_the_saves(client):
    bad = {"account_holder": "Sara Müller", "iban": "DE89370400440532013001"}  # checksum
    for _ in range(12):
        assert client.put("/me/bank-account", json=bad, headers=bearer(SARA)).status_code == 422
    good = {"account_holder": "Sara Müller", "iban": IBAN}
    assert client.put("/me/bank-account", json=good, headers=bearer(SARA)).status_code == 200


def test_the_public_invite_preview_has_one_limit_for_everyone(client):
    # Render's docs don't say which forwarded header a client can't fake, so the
    # preview isn't counted per address: a faked header changes nothing.
    for i in range(300):
        response = client.get("/invites/unknown", headers={"X-Forwarded-For": f"10.0.0.{i}"})
        assert response.status_code == 404
    response = client.get("/invites/unknown", headers={"X-Forwarded-For": "10.9.9.9"})
    assert response.status_code == 429
    assert "retry-after" in response.headers


def test_the_limits_can_be_switched_off(client, monkeypatch):
    monkeypatch.setattr(settings, "rate_limits", False)
    for _ in range(70):
        assert patch_name(client, SARA).status_code == 200


@pytest.mark.parametrize("limiter", ["WRITES", "INVITES", "BANK_ACCOUNT", "INVITE_PREVIEW"])
def test_the_counters_hold_no_addresses(client, limiter):
    client.get("/invites/unknown")
    patch_name(client, SARA)
    for key in getattr(rate_limit, limiter).keys():
        assert key == "everyone" or len(key) == 36  # a user id (UUID), never an IP
