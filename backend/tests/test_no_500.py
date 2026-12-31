"""No bad input gives a 500 (issue #34). Runs in CI on every push.

Every route the API has, read from its OpenAPI schema, so a new route is included
without changing this file. Each gets the same number of requests with random path
values, query values, JSON bodies (from the route's schema, then broken on purpose),
raw bytes and logins, in whole rounds for about 20 seconds (more requests on a
faster machine). The seed is fixed, so the requests come in the same order on every
run: a failure names its request number and round count. To repeat one found on a
faster machine (CI), run with NO_500_ROUNDS set to that round count.

Rate limits are off here, or most requests would end as 429 and hide the real
checks. Each request gets its own session on a savepoint, like one session per
request in production; everything is rolled back at the end. Nothing is sent
anywhere: the receipt reader and Supabase are stand-ins.
"""

import io
import json
import os
import random
import time
import uuid
from urllib.parse import quote

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session

from app.auth import JwksCache, get_jwks
from app.db import get_session
from app.delete_account import get_supabase_admin
from app.main import app
from app.receipt_reader import get_receipt_reader
from app.settings import settings
from app.supabase_admin import SupabaseUnavailable
from tests.tokens import KEY, bearer, jwk_set, token

SEED = 20261231
SECONDS = 20  # whole rounds over all routes until then; the sequence stays the same
MIN_ROUNDS, MAX_ROUNDS = 10, 500  # requests per route
SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))
METHODS = {"get", "post", "put", "patch", "delete"}


class SupabaseDown:
    """DELETE /me answers 503, so the test user stays for the next requests."""

    def delete_user(self, user_id: uuid.UUID) -> None:
        raise SupabaseUnavailable()


class RandomReader:
    """Answers like a receipt reader, but with random (often wrong) content."""

    def __init__(self, fuzz: "Fuzz"):
        self.fuzz = fuzz

    def read(self, jpeg: bytes) -> dict:
        # Always a dict: the real reader raises ReceiptUnreadable for anything else.
        rng = self.fuzz.rng
        good = {
            "shop": "REWE",
            "date": "2026-12-20",
            "currency": "EUR",
            "total_cents": 1234,
            "items": [{"title": "Pizza", "amount_cents": 999}, self.fuzz.junk()],
        }
        return {k: (self.fuzz.junk() if rng.random() < 0.4 else v) for k, v in good.items()}


def image(fmt: str, size: tuple[int, int]) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, "white").save(out, fmt)
    return out.getvalue()


IMAGES = [image("JPEG", (40, 20)), image("PNG", (20, 40)), image("JPEG", (1, 1))]


class Fuzz:
    def __init__(self, schema: dict, ids: dict[str, list[str]]):
        self.rng = random.Random(SEED)
        self.schema, self.ids = schema, ids
        self.strings = [
            "",
            " ",
            "Pizza",
            "🏖️ Döner & Café",
            "\x00",
            "\u202e",
            "x" * 51,
            "x" * 3000,
            "2026-12-20",
            "2026-02-30",
            "1900-01-01",
            "9999-12-31",
            "DELETE",
            "equal",
            "exact",
            "shares",
            "girocode",
            "paypal",
            "cash",
            "DE89370400440532013000",
            "COBADEFFXXX",
            "Sara Müller",
            "李明",
            "' OR 1=1 --",
            "%00",
            "../../etc/passwd",
            "null",
            "-1",
            "1e309",
            str(uuid.uuid4()),
        ]
        self.ints = [0, 1, -1, 2, 99, 100, 1000, 2**31, 2**53 + 1, 2**63, -(2**63), 10**30]

    def pick(self, items):
        return self.rng.choice(items)

    def known_id(self) -> str:
        return self.pick([v for values in self.ids.values() for v in values])

    def junk(self, depth: int = 0):
        kinds = ["str", "int", "float", "bool", "null", "list", "dict", "id"]
        if depth > 2:
            kinds = kinds[:5]
        kind = self.pick(kinds)
        if kind == "str":
            return self.pick(self.strings)
        if kind == "int":
            return self.pick(self.ints)
        if kind == "float":
            return self.pick([0.5, -0.0, 12.34, 1e308, -1e308])
        if kind == "bool":
            return self.pick([True, False])
        if kind == "null":
            return None
        if kind == "list":
            return [self.junk(depth + 1) for _ in range(self.rng.randint(0, 4))]
        if kind == "dict":
            return {self.pick(self.strings)[:20]: self.junk(depth + 1) for _ in range(3)}
        return self.known_id()

    def resolve(self, node: dict) -> dict:
        while "$ref" in node:
            node = self.schema["components"]["schemas"][node["$ref"].split("/")[-1]]
        return node

    def value(self, node: dict, depth: int = 0):
        """Mostly what the schema asks for, sometimes anything at all."""
        node = self.resolve(node)
        if self.rng.random() < 0.12 or depth > 5:
            return self.junk()
        for key in ("anyOf", "oneOf"):
            if key in node:
                return self.value(self.pick(node[key]), depth + 1)
        if "allOf" in node:
            return self.value(node["allOf"][0], depth + 1)
        if "enum" in node:
            return self.pick(node["enum"])
        if "const" in node:
            return node["const"]
        kind = node.get("type")
        if kind == "object" or "properties" in node:
            out = {}
            for name, sub in node.get("properties", {}).items():
                if self.rng.random() < 0.9:
                    out[name] = self.value(sub, depth + 1)
            if self.rng.random() < 0.1:
                out["unexpected"] = self.junk()
            return out
        if kind == "array":
            items = node.get("items", {})
            return [self.value(items, depth + 1) for _ in range(self.rng.randint(0, 5))]
        if kind == "integer":
            edges = [node.get(k) for k in ("minimum", "maximum") if k in node]
            near = [e + d for e in edges for d in (-1, 0, 1)]
            return self.pick(self.ints + near * 3)
        if kind == "number":
            return self.pick([0, 1.5, -1, 1e300])
        if kind == "boolean":
            return self.pick([True, False])
        if kind == "null":
            return None
        if kind == "string":
            if node.get("format") == "uuid" or self.rng.random() < 0.3:
                return self.known_id()
            return self.pick(self.strings)
        return self.junk()

    def broken(self, value):
        """A copy of value with one place (maybe none) replaced by something odd."""
        if isinstance(value, dict) and value and self.rng.random() < 0.85:
            key = self.pick(list(value))
            roll = self.rng.random()
            if roll < 0.15:
                return {k: v for k, v in value.items() if k != key}  # left out
            return {**value, key: self.broken(value[key])}
        if isinstance(value, list) and value and self.rng.random() < 0.85:
            i = self.rng.randrange(len(value))
            roll = self.rng.random()
            if roll < 0.2:
                return value + [value[i]]  # twice
            if roll < 0.35:
                return value[:i] + value[i + 1 :]
            return value[:i] + [self.broken(value[i])] + value[i + 1 :]
        if self.rng.random() < 0.1:
            return value  # unchanged: the body passes
        return self.junk()

    def path_value(self, name: str, valid: bool = False) -> str:
        own = self.ids.get(name.removesuffix("_id"))
        if own and (valid or self.rng.random() < 0.5):
            return quote(self.pick(own), safe="")
        if name == "token":
            options = self.ids["token"] * 4 + ["x", "a" * 500, str(uuid.uuid4())]
        else:
            options = [self.known_id() for _ in range(6)]
            options += [str(uuid.uuid4()), "not-a-uuid", "0", "a" * 300, "%00", "🏖️"]
        return quote(self.pick(options), safe="")

    def query(self, operation: dict) -> dict:
        params = {}
        for p in operation.get("parameters", []):
            if p["in"] == "query" and self.rng.random() < 0.8:
                value = self.value(p.get("schema", {}))
                params[p["name"]] = value if isinstance(value, str | int) else json.dumps(value)
        if self.rng.random() < 0.1:
            params["unexpected"] = "1"
        return params

    def headers(self) -> dict:
        login = self.rng.random()
        if login < 0.7:
            return bearer(SARA)
        if login < 0.82:
            return bearer(JONAS)
        if login < 0.9:
            return bearer(LEA)  # in no group
        if login < 0.95:
            return {}
        return {"Authorization": self.pick(["Bearer x.y.z", "Bearer ", "Basic abc"])}

    def body(self, operation: dict, good: list | None) -> dict:
        """Keyword arguments for the request: json=, or content= with a content type."""
        content = operation.get("requestBody", {}).get("content", {})
        roll = self.rng.random()
        if good and roll < 0.5:
            return {"json": self.broken(self.pick(good))}
        if "application/json" in content and roll < 0.8:
            return {"json": self.value(content["application/json"]["schema"])}
        if roll < 0.9 or not content:
            raw = self.pick(
                [
                    b"",
                    b"{",
                    b"null",
                    b"[]",
                    b"\xff\xfe\x00",
                    json.dumps(self.junk()).encode(),
                    *IMAGES,
                    b"\xff\xd8\xff" + bytes(self.rng.randrange(256) for _ in range(300)),
                    bytes(self.rng.randrange(256) for _ in range(2000)),
                ]
            )
            kind = self.pick(["application/json", "image/jpeg", "image/png", "text/plain"])
            return {"content": raw, "headers": {"Content-Type": kind}}
        return {}


@pytest.fixture
def fuzz_client(db, monkeypatch):
    connection = db.get_bind()

    def session_per_request():
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            yield session

    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(settings, "rate_limits", False)
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks
    app.dependency_overrides[get_session] = session_per_request
    app.dependency_overrides[get_supabase_admin] = lambda: SupabaseDown()
    # One event loop for all requests (without "with", each request starts its own).
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client
    app.dependency_overrides.clear()


def some_real_data(client: TestClient) -> dict[str, list[str]]:
    """A group with an expense, a settlement and an invite, so ids are sometimes right."""

    def ok(response):
        assert response.status_code < 300, response.text
        return response.json()

    sara = ok(client.get("/me", headers=bearer(SARA)))["id"]
    jonas = ok(client.get("/me", headers=bearer(JONAS)))["id"]
    ok(client.get("/me", headers=bearer(LEA)))
    group = ok(client.post("/groups", json={"name": "Trip", "emoji": "🏖️"}, headers=bearer(SARA)))
    gid = group["id"]
    link = ok(client.post(f"/groups/{gid}/invites", headers=bearer(SARA)))["token"]
    ok(client.post(f"/invites/{link}/accept", headers=bearer(JONAS)))
    expense = {
        "title": "Pizza",
        "amount_cents": 3000,
        "date": "2026-12-20",
        "paid_by_id": sara,
        "split": {"type": "equal", "participant_ids": [sara, jonas]},
    }
    eid = ok(client.post(f"/groups/{gid}/expenses", json=expense, headers=bearer(SARA)))["id"]
    payment = {"from_user_id": jonas, "to_user_id": sara, "amount_cents": 500, "method": "cash"}
    sid = ok(client.post(f"/groups/{gid}/settlements", json=payment, headers=bearer(JONAS)))["id"]
    account = {"account_holder": "Sara Müller", "iban": "DE89370400440532013000"}
    ok(client.put("/me/bank-account", json=account, headers=bearer(SARA)))
    return {"group": [gid], "user": [sara, jonas], "expense": [eid], "settlement": [sid],
            "token": [link]}  # fmt: skip


def good_bodies(ids: dict[str, list[str]]) -> dict[tuple[str, str], list]:
    """Bodies that pass, for routes known today; the fuzz breaks one place in them.

    A route missing here (a new one) still gets bodies made from its schema.
    """
    sara, jonas = ids["user"]
    equal = {
        "title": "Pizza",
        "amount_cents": 3000,
        "date": "2026-12-20",
        "paid_by_id": sara,
        "split": {"type": "equal", "participant_ids": [sara, jonas]},
    }
    exact = {
        **equal,
        "split": {
            "type": "exact",
            "shares": [
                {"user_id": sara, "amount_cents": 1001},
                {"user_id": jonas, "amount_cents": 1999},
            ],
        },
    }
    payment = {"from_user_id": jonas, "to_user_id": sara, "amount_cents": 500, "method": "cash"}
    account = {"account_holder": "Sara Müller", "iban": "DE89370400440532013000", "bic": None}
    expense_routes = ("/groups/{group_id}/expenses", "/groups/{group_id}/expenses/{expense_id}")
    return {
        ("post", "/groups"): [{"name": "Trip", "emoji": "🏖️"}],
        ("patch", "/groups/{group_id}"): [{"name": "Flat 4B", "emoji": "🏠"}],
        ("patch", "/me"): [{"name": "Sara", "paypal_me": "SaraM"}, {"paypal_me": None}],
        ("post", expense_routes[0]): [equal, exact],
        ("put", expense_routes[1]): [equal, exact],
        ("post", "/groups/{group_id}/settlements"): [payment],
        ("put", "/me/bank-account"): [account],
        ("delete", "/me"): [{"confirm": "DELETE"}],
    }


def test_no_route_answers_500_to_bad_input(fuzz_client):
    client = fuzz_client
    ids = some_real_data(client)
    schema = app.openapi()
    fuzz = Fuzz(schema, ids)
    good = good_bodies(ids)
    app.dependency_overrides[get_receipt_reader] = lambda: RandomReader(fuzz)
    operations = [
        (method, path, op)
        for path, ops in schema["paths"].items()
        for method, op in ops.items()
        if method in METHODS
    ]
    assert len(operations) >= 25  # read from the app: new routes are added by themselves
    assert set(good) <= {(m, p) for m, p, _ in operations}

    failures, statuses, number = [], {}, 0
    started = time.monotonic()
    fixed = int(os.environ.get("NO_500_ROUNDS", "0"))
    rounds = 0
    while (
        rounds < fixed
        if fixed
        else rounds < MIN_ROUNDS or (time.monotonic() - started < SECONDS and rounds < MAX_ROUNDS)
    ):
        rounds += 1
        for method, template, op in operations:
            number += 1
            # Some requests are entirely right, so each route's success path runs too.
            valid = fuzz.rng.random() < 0.15
            path = template
            for p in op.get("parameters", []):
                if p["in"] == "path":
                    path = path.replace("{" + p["name"] + "}", fuzz.path_value(p["name"], valid))
            kwargs = {}
            if valid and (method, template) in good:
                kwargs = {"json": fuzz.pick(good[(method, template)])}
            elif method != "get":
                kwargs = fuzz.body(op, good.get((method, template)))
            headers = {**(bearer(SARA) if valid else fuzz.headers()), **kwargs.pop("headers", {})}
            response = client.request(
                method.upper(), path, params=fuzz.query(op), headers=headers, **kwargs
            )
            statuses.setdefault(f"{method.upper()} {template}", set()).add(response.status_code)
            # 503 is an answer, not a crash: Supabase is "down" here, and a slow test
            # machine may hit the query timeout.
            if response.status_code >= 500 and response.status_code != 503:
                failures.append(f"#{number} {method.upper()} {path}: {response.status_code}")
    took = time.monotonic() - started
    print(f"{number} requests ({rounds} per route) in {took:.1f} s")
    for route, seen in sorted(statuses.items()):
        print(route, sorted(seen))

    where = f"seed {SEED}, {rounds} rounds (NO_500_ROUNDS={rounds} repeats it): "
    assert failures == [], where + "; ".join(failures[:10])
    # Every route really answered (none skipped by a mistake in this test).
    assert set(statuses) == {f"{m.upper()} {p}" for m, p, _ in operations}
    assert took < 120, f"took {took:.0f} s"
