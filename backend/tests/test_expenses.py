"""Expenses (docs/api.md, "Expenses")."""

import base64
import random
import threading
import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, event, func, select

import app.expenses as expenses_module
from app.auth import JwksCache, get_jwks
from app.db import SessionLocal, engine
from app.main import app
from app.models import (
    BankAccount,
    Expense,
    ExpenseShare,
    Group,
    GroupMember,
    Invite,
    Settlement,
    User,
)
from app.money import MAX_AMOUNT_CENTS
from app.settings import settings
from tests.test_groups import add_member, create_group, user_id
from tests.tokens import KEY, bearer, jwk_set, token

SARA, JONAS, LEA, TOM = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea", "Tom"))


def setup_group(client, db, *toks):
    """A group made by the first token, with the others as members. Returns (id, user ids)."""
    ids = [user_id(client, t) for t in toks]
    group = create_group(client, toks[0])
    for member in ids[1:]:
        add_member(db, group["id"], member)
    return group["id"], ids


def equal(paid_by, participants, amount=1000, **extra) -> dict:
    return {
        "title": "Groceries at REWE",
        "amount_cents": amount,
        "date": "2026-12-20",
        "paid_by_id": str(paid_by),
        "split": {"type": "equal", "participant_ids": [str(p) for p in participants]},
        **extra,
    }


def exact(paid_by, shares: dict, amount=None, **extra) -> dict:
    return {
        **equal(paid_by, [], amount if amount is not None else sum(shares.values())),
        "split": {
            "type": "exact",
            "shares": [{"user_id": str(u), "amount_cents": c} for u, c in shares.items()],
        },
        **extra,
    }


def by_shares(paid_by, weights: dict, amount=1000, **extra) -> dict:
    return {
        **equal(paid_by, [], amount),
        "split": {
            "type": "shares",
            "shares": [{"user_id": str(u), "weight": w} for u, w in weights.items()],
        },
        **extra,
    }


def post(client, tok, gid, body):
    return client.post(f"/groups/{gid}/expenses", json=body, headers=bearer(tok))


def created(client, tok, gid, body) -> dict:
    response = post(client, tok, gid, body)
    assert response.status_code == 201, response.text
    return response.json()


def balances(client, tok, gid) -> dict:
    response = client.get(f"/groups/{gid}/balances", headers=bearer(tok))
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    assert sum(i["balance_cents"] for i in items) == 0
    return {uuid.UUID(i["user"]["id"]): i["balance_cents"] for i in items}


def test_equal_split_gives_leftover_cents_to_the_first_ids(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    expense = created(client, SARA, gid, equal(sara, [lea, jonas, sara]))
    names = {sara: "Sara", jonas: "Jonas", lea: "Lea"}
    first, second, third = sorted([sara, jonas, lea])
    assert expense == {
        "id": expense["id"],
        "group": {"id": gid, "name": "Flat 4B"},
        "title": "Groceries at REWE",
        "amount_cents": 1000,
        "date": "2026-12-20",
        "paid_by": {"id": str(sara), "name": "Sara"},
        "split_type": "equal",
        "shares": [
            {"user": {"id": str(u), "name": names[u]}, "amount_cents": c, "weight": None}
            for u, c in ((first, 334), (second, 333), (third, 333))
        ],
        "your_net_cents": 1000 - {first: 334, second: 333, third: 333}[sara],
        "created_by": {"id": str(sara), "name": "Sara"},
        "created_at": expense["created_at"],
    }
    assert expense["created_at"].endswith("Z")


@pytest.mark.parametrize(
    ("amount", "people", "expected"),
    [(1001, 3, [334, 334, 333]), (1002, 3, [334, 334, 334]), (1, 2, [1, 0]), (7, 4, [2, 2, 2, 1])],
)
def test_equal_split_follows_the_money_rules(client, db, amount, people, expected):
    toks = (SARA, JONAS, LEA, TOM)[:people]
    gid, ids = setup_group(client, db, *toks)
    expense = created(client, SARA, gid, equal(ids[0], ids, amount))
    assert [s["user"]["id"] for s in expense["shares"]] == [str(i) for i in sorted(ids)]
    assert [s["amount_cents"] for s in expense["shares"]] == expected


def test_exact_split_keeps_the_typed_shares(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    expense = created(client, JONAS, gid, exact(sara, {lea: 300, jonas: 700, sara: 0}))
    assert expense["split_type"] == "exact"
    shares = {s["user"]["id"]: s["amount_cents"] for s in expense["shares"]}
    assert shares == {str(sara): 0, str(jonas): 700, str(lea): 300}
    assert [s["user"]["id"] for s in expense["shares"]] == sorted(shares)
    assert expense["your_net_cents"] == -700  # seen by Jonas, who didn't pay
    assert expense["created_by"]["name"] == "Jonas"


def test_shares_split_by_weights_and_returns_them(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    # Sara counts 2 (she pays for her partner too); Lea isn't on it at all.
    expense = created(client, JONAS, gid, by_shares(jonas, {jonas: 1, sara: 2}, 10000))
    assert expense["split_type"] == "shares"
    assert {s["user"]["id"]: (s["amount_cents"], s["weight"]) for s in expense["shares"]} == {
        str(sara): (6667, 2),
        str(jonas): (3333, 1),
    }
    assert [s["user"]["id"] for s in expense["shares"]] == sorted([str(sara), str(jonas)])
    assert expense["your_net_cents"] == 10000 - 3333
    listed = client.get(f"/groups/{gid}/expenses", headers=bearer(LEA)).json()["items"]
    assert listed[0]["shares"] == expense["shares"]
    assert balances(client, SARA, gid) == {sara: -6667, jonas: 6667, lea: 0}


def test_equal_weights_split_like_an_equal_split(client, db):
    gid, ids = setup_group(client, db, SARA, JONAS, LEA)
    shares = created(client, SARA, gid, by_shares(ids[0], dict.fromkeys(ids, 3), 1001))
    equally = created(client, SARA, gid, equal(ids[0], ids, 1001))
    assert [s["amount_cents"] for s in shares["shares"]] == [
        s["amount_cents"] for s in equally["shares"]
    ]


def test_equal_and_exact_shares_have_no_weight(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    for body in (equal(sara, [sara, jonas]), exact(sara, {sara: 600, jonas: 400})):
        expense = created(client, SARA, gid, body)
        assert [s["weight"] for s in expense["shares"]] == [None, None]
    assert db.scalar(select(func.count()).where(ExpenseShare.weight.is_not(None))) == 0


def test_put_replaces_the_split_and_a_type_change_clears_the_weights(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    expense = created(client, SARA, gid, by_shares(sara, {sara: 2, jonas: 1}, 900))
    url = f"/groups/{gid}/expenses/{expense['id']}"

    def put(body) -> dict:
        response = client.put(url, json=body, headers=bearer(JONAS))
        assert response.status_code == 200, response.text
        return response.json()

    def stored_weights() -> dict:
        rows = db.execute(
            select(ExpenseShare.user_id, ExpenseShare.weight).where(
                ExpenseShare.expense_id == uuid.UUID(expense["id"])
            )
        )
        return dict(rows.all())

    # New weights, new people: the whole split is replaced.
    new = put(by_shares(sara, {jonas: 1, lea: 3}, 900))
    assert {s["user"]["id"]: (s["amount_cents"], s["weight"]) for s in new["shares"]} == {
        str(jonas): (225, 1),
        str(lea): (675, 3),
    }
    assert stored_weights() == {jonas: 1, lea: 3}
    # To exact and to equal: no weights left anywhere.
    for body, split_type in (
        (exact(sara, {sara: 500, jonas: 400}), "exact"),
        (equal(sara, [sara, lea], 900), "equal"),
    ):
        new = put(body)
        assert new["split_type"] == split_type
        assert all(s["weight"] is None for s in new["shares"])
        assert set(stored_weights().values()) == {None}
    # And back to shares.
    assert [s["weight"] for s in put(by_shares(sara, {sara: 5}, 900))["shares"]] == [5]
    assert stored_weights() == {sara: 5}


def test_payer_does_not_have_to_be_a_participant(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    expense = created(client, SARA, gid, equal(sara, [jonas], 500))
    assert expense["your_net_cents"] == 500
    assert balances(client, SARA, gid) == {sara: 500, jonas: -500}


def test_currency_eur_is_accepted_and_tomorrow_is_not_too_far(client, db):
    gid, (sara,) = setup_group(client, db, SARA)
    tomorrow = (datetime.now(UTC).date() + timedelta(days=1)).isoformat()
    created(client, SARA, gid, equal(sara, [sara], currency="EUR", date=tomorrow))


def bad_bodies(sara, jonas, outsider, gone):
    # 3 days: past the limit everywhere on Earth (see test_tomorrow_is_allowed_in_every_time_zone).
    in_two_days = (datetime.now(UTC).date() + timedelta(days=3)).isoformat()
    ok = equal(sara, [sara, jonas])
    return [
        ({**ok, "title": ""}, "title", None),
        ({**ok, "title": "  "}, "title", None),
        ({**ok, "title": "x" * 101}, "title", None),
        ({**ok, "title": "a\x00b"}, "title", None),
        ({**ok, "amount_cents": 0}, "amount_cents", None),
        ({**ok, "amount_cents": -100}, "amount_cents", None),
        ({**ok, "amount_cents": 12.5}, "amount_cents", None),
        ({**ok, "amount_cents": 1250.0}, "amount_cents", None),
        ({**ok, "amount_cents": "1250"}, "amount_cents", None),
        ({**ok, "amount_cents": True}, "amount_cents", None),
        ({**ok, "amount_cents": MAX_AMOUNT_CENTS + 1}, "amount_cents", None),
        ({**ok, "date": in_two_days}, "date", None),
        ({**ok, "date": "20.12.2026"}, "date", None),
        ({k: v for k, v in ok.items() if k != "date"}, "date", None),
        ({**ok, "currency": "USD"}, "currency", None),
        ({**ok, "split": {"type": "percent"}}, "split", None),
        (equal(sara, []), "split", None),
        (equal(sara, [sara, sara]), "split", None),
        (exact(sara, {sara: 500}, 1000), "split", "shares_do_not_add_up"),
        ({**exact(sara, {sara: 1000}), "split": {"type": "exact", "shares": []}}, "split", None),
        (
            {
                **ok,
                "split": {
                    "type": "exact",
                    "shares": [
                        {"user_id": str(sara), "amount_cents": 500},
                        {"user_id": str(sara), "amount_cents": 500},
                    ],
                },
            },
            "split",
            None,
        ),
        (exact(sara, {sara: 1100, jonas: -100}), "split", None),
        (equal(outsider, [sara]), "paid_by_id", None),
        (equal(sara, [sara, outsider]), "split", None),
        (exact(sara, {outsider: 1000}), "split", None),
        (equal(gone, [sara]), "paid_by_id", None),
        (equal(sara, [sara, gone]), "split", None),
        # split by shares: whole-number weights from 1 to 10,000, each person once
        (by_shares(sara, {sara: 0, jonas: 1}), "split", None),
        (by_shares(sara, {sara: -1}), "split", None),
        (by_shares(sara, {sara: 10001}), "split", None),
        (by_shares(sara, {sara: 1.5}), "split", None),
        (by_shares(sara, {sara: 2.0}), "split", None),
        (by_shares(sara, {sara: "2"}), "split", None),
        (by_shares(sara, {sara: True}), "split", None),
        (by_shares(sara, {sara: None}), "split", None),
        (by_shares(sara, {}), "split", None),
        (
            {
                **ok,
                "split": {
                    "type": "shares",
                    "shares": [{"user_id": str(sara), "weight": 1}] * 2,
                },
            },
            "split",
            None,
        ),
        (
            {**ok, "split": {"type": "shares", "shares": [{"user_id": str(sara)}]}},
            "split",
            None,
        ),
        (
            {
                **ok,
                "split": {
                    "type": "shares",
                    "shares": [{"user_id": str(sara), "weight": 1, "amount_cents": 1000}],
                },
            },
            "split",
            None,
        ),
        (by_shares(sara, {sara: 1, outsider: 1}), "split", None),
        (by_shares(sara, {sara: 1, gone: 1}), "split", None),
        ({**ok, "created_by_id": str(jonas)}, "created_by_id", None),
    ]


def test_bad_expenses_are_rejected_with_the_field(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    outsider = user_id(client, LEA)
    gone = uuid.uuid4()
    db.add(User(id=gone, name="Deleted user", deleted_at=datetime.now(UTC)))
    db.flush()
    add_member(db, gid, gone)
    for body, field, code in bad_bodies(sara, jonas, outsider, gone):
        response = post(client, SARA, gid, body)
        assert response.status_code == 422, (body, response.text)
        error = response.json()["error"]
        assert error["code"] == (code or "validation_error"), body
        assert [f.split(".")[0] for f in error["fields"]] == [field], (body, error)
    assert db.scalar(select(func.count()).where(Expense.group_id == uuid.UUID(gid))) == 0


ENDPOINTS = [
    ("POST", "/groups/{g}/expenses"),
    ("GET", "/groups/{g}/expenses"),
    ("GET", "/expenses"),
    ("PUT", "/groups/{g}/expenses/{e}"),
    ("DELETE", "/groups/{g}/expenses/{e}"),
]


@pytest.mark.parametrize(("method", "path"), ENDPOINTS)
@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_expense_endpoints_need_a_login(client, method, path, headers):
    url = path.format(g=uuid.uuid4(), e=uuid.uuid4())
    response = client.request(method, url, json={}, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


@pytest.mark.parametrize(("method", "path"), [e for e in ENDPOINTS if "{g}" in e[1]])
def test_not_a_member_unknown_group_and_other_groups_expense_give_the_same_404(
    client, db, method, path
):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    expense = created(client, SARA, gid, equal(sara, [sara, jonas]))
    other_gid, (lea,) = setup_group(client, db, LEA)
    other = created(client, LEA, other_gid, equal(lea, [lea]))
    body = equal(sara, [sara])
    cases = [
        (LEA, gid, expense["id"]),  # not a member
        (SARA, str(uuid.uuid4()), expense["id"]),  # unknown group
        (SARA, "not-a-uuid", expense["id"]),
    ]
    if "{e}" in path:
        cases += [
            (SARA, gid, other["id"]),  # an expense from another group
            (SARA, gid, str(uuid.uuid4())),  # unknown expense
            (SARA, gid, "not-a-uuid"),
        ]
    responses = [
        client.request(method, path.format(g=g, e=e), json=body, headers=bearer(tok))
        for tok, g, e in cases
    ]
    assert {r.status_code for r in responses} == {404}
    assert all(r.json() == responses[0].json() for r in responses)
    assert responses[0].json()["error"]["code"] == "not_found"
    after = client.get(f"/groups/{gid}/expenses", headers=bearer(SARA)).json()["items"]
    assert [e["id"] for e in after] == [expense["id"]]  # nothing was changed


def all_pages(client, tok, url, limit) -> list[list[str]]:
    pages, cursor = [], None
    while True:
        params = {"limit": limit, **({"cursor": cursor} if cursor else {})}
        response = client.get(url, params=params, headers=bearer(tok))
        assert response.status_code == 200, response.text
        body = response.json()
        pages.append([e["id"] for e in body["items"]])
        cursor = body["next_cursor"]
        if cursor is None:
            return pages


def order_key(expense: dict):
    return (expense["date"], expense["created_at"], expense["id"])


def test_list_is_newest_first_and_paging_survives_equal_dates(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    dates = ["2026-12-20"] * 5 + ["2026-12-18", "2026-12-21", "2026-12-20", "2026-12-01"]
    for i, d in enumerate(dates):
        created(client, SARA, gid, equal(sara, [sara, jonas], 100 + i, date=d))
    everything = client.get(f"/groups/{gid}/expenses", headers=bearer(SARA)).json()
    assert everything["next_cursor"] is None
    items = everything["items"]
    assert len(items) == 9
    assert items == sorted(items, key=order_key, reverse=True)

    for limit in (1, 2, 4, 9, 100):
        pages = all_pages(client, SARA, f"/groups/{gid}/expenses", limit)
        assert [i for page in pages for i in page] == [e["id"] for e in items]
        assert all(len(page) <= limit for page in pages)


def test_paging_survives_an_expense_added_between_two_pages(client, db):
    gid, (sara,) = setup_group(client, db, SARA)
    for i in range(6):
        created(client, SARA, gid, equal(sara, [sara], 100 + i, date="2026-12-10"))
    url = f"/groups/{gid}/expenses"
    first = client.get(url, params={"limit": 3}, headers=bearer(SARA)).json()
    newest = created(client, SARA, gid, equal(sara, [sara], date="2026-12-22"))
    oldest = created(client, SARA, gid, equal(sara, [sara], date="2026-12-01"))
    seen = [e["id"] for e in first["items"]]
    cursor = first["next_cursor"]
    while cursor:
        page = client.get(url, params={"limit": 3, "cursor": cursor}, headers=bearer(SARA)).json()
        seen += [e["id"] for e in page["items"]]
        cursor = page["next_cursor"]
    assert len(seen) == len(set(seen)) == 7  # the 6 old ones once each, plus the older new one
    assert newest["id"] not in seen  # it belongs on page 1, which was already read
    assert seen[-1] == oldest["id"]


@pytest.mark.parametrize(
    ("params", "field"),
    [
        ({"limit": 0}, "limit"),
        ({"limit": 101}, "limit"),
        ({"limit": "ten"}, "limit"),
        ({"cursor": "nonsense"}, "cursor"),
        ({"cursor": "eyJ4IjogMX0"}, "cursor"),  # valid base64, wrong content
    ],
)
def test_bad_paging_parameters_are_422(client, db, params, field):
    gid, _ = setup_group(client, db, SARA)
    for url in (f"/groups/{gid}/expenses", "/expenses"):
        response = client.get(url, params=params, headers=bearer(SARA))
        assert response.status_code == 422
        assert list(response.json()["error"]["fields"]) == [field]


def test_default_page_is_20(client, db):
    gid, (sara,) = setup_group(client, db, SARA)
    for i in range(21):
        created(client, SARA, gid, equal(sara, [sara], 100 + i))
    body = client.get(f"/groups/{gid}/expenses", headers=bearer(SARA)).json()
    assert len(body["items"]) == 20
    assert body["next_cursor"] is not None


def test_all_expenses_are_from_your_groups_only(client, db):
    flat, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    trip, _ = setup_group(client, db, SARA)
    theirs, (lea,) = setup_group(client, db, LEA)
    mine = [
        created(client, SARA, flat, equal(sara, [sara, jonas], date="2026-12-19")),
        created(client, SARA, trip, equal(sara, [sara], date="2026-12-21")),
    ]
    created(client, LEA, theirs, equal(lea, [lea]))
    response = client.get("/expenses", headers=bearer(SARA))
    assert response.status_code == 200
    assert [e["id"] for e in response.json()["items"]] == [mine[1]["id"], mine[0]["id"]]
    assert {e["group"]["id"] for e in response.json()["items"]} == {flat, trip}
    assert [e["id"] for e in client.get("/expenses", headers=bearer(JONAS)).json()["items"]] == [
        mine[0]["id"]
    ]
    pages = all_pages(client, SARA, "/expenses", 1)
    assert [i for p in pages for i in p] == [mine[1]["id"], mine[0]["id"]]


def test_put_replaces_the_expense_and_its_shares(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    expense = created(client, SARA, gid, equal(sara, [sara, jonas, lea], 900))
    url = f"/groups/{gid}/expenses/{expense['id']}"
    body = exact(jonas, {jonas: 200, lea: 800}, title="Train tickets", date="2026-12-19")
    response = client.put(url, json=body, headers=bearer(LEA))  # any member may fix it
    assert response.status_code == 200
    new = response.json()
    assert (new["id"], new["created_by"], new["created_at"]) == (
        expense["id"],
        expense["created_by"],
        expense["created_at"],
    )
    assert (new["title"], new["amount_cents"], new["date"], new["split_type"]) == (
        "Train tickets",
        1000,
        "2026-12-19",
        "exact",
    )
    assert {s["user"]["id"]: s["amount_cents"] for s in new["shares"]} == {
        str(jonas): 200,
        str(lea): 800,
    }
    assert new["your_net_cents"] == -800
    assert balances(client, SARA, gid) == {sara: 0, jonas: 800, lea: -800}
    shares = select(func.count()).where(ExpenseShare.expense_id == uuid.UUID(expense["id"]))
    assert db.scalar(shares) == 2


def test_put_validates_like_post(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    expense = created(client, SARA, gid, equal(sara, [sara, jonas]))
    url = f"/groups/{gid}/expenses/{expense['id']}"
    response = client.put(url, json=exact(sara, {sara: 1}, 2), headers=bearer(SARA))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "shares_do_not_add_up"
    assert client.get(f"/groups/{gid}/expenses", headers=bearer(SARA)).json()["items"] == [expense]


def test_deleted_users_already_on_an_expense_may_stay_on_put(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    gone, also_gone = uuid.uuid4(), uuid.uuid4()
    for member in (gone, also_gone):
        db.add(User(id=member, name="Deleted user", email=None))
        db.flush()
        add_member(db, gid, member)
    expense = created(client, SARA, gid, equal(gone, [sara, gone], 1000))
    db.execute(
        User.__table__.update()
        .where(User.id.in_([gone, also_gone]))
        .values(deleted_at=datetime.now(UTC))
    )
    url = f"/groups/{gid}/expenses/{expense['id']}"

    still_there = client.put(url, json=equal(gone, [sara, gone], 1200), headers=bearer(SARA))
    assert still_there.status_code == 200, still_there.text
    assert still_there.json()["paid_by"] == {
        "id": str(gone),
        "name": "Deleted user",
        "deleted": True,
    }
    shared = {s["user"]["id"]: s["user"] for s in still_there.json()["shares"]}
    assert shared[str(gone)] == {"id": str(gone), "name": "Deleted user", "deleted": True}
    assert shared[str(sara)] == {"id": str(sara), "name": "Sara"}

    for body, field in (
        (equal(gone, [sara, also_gone]), "split"),  # a deleted user who wasn't on it
        (equal(also_gone, [sara, gone]), "paid_by_id"),
    ):
        response = client.put(url, json=body, headers=bearer(SARA))
        assert response.status_code == 422
        assert list(response.json()["error"]["fields"]) == [field]
    assert balances(client, SARA, gid) == {sara: -600, jonas: 0, gone: 600, also_gone: 0}


def test_delete_removes_the_expense_and_its_shares(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    keep = created(client, SARA, gid, equal(sara, [sara, jonas], 400))
    gone = created(client, SARA, gid, equal(jonas, [sara, jonas], 1000))
    url = f"/groups/{gid}/expenses/{gone['id']}"
    response = client.delete(url, headers=bearer(JONAS))
    assert response.status_code == 204
    assert response.content == b""
    assert client.delete(url, headers=bearer(JONAS)).status_code == 404
    assert client.put(url, json=equal(sara, [sara]), headers=bearer(JONAS)).status_code == 404
    items = client.get(f"/groups/{gid}/expenses", headers=bearer(SARA)).json()["items"]
    assert [e["id"] for e in items] == [keep["id"]]
    shares = select(func.count()).where(ExpenseShare.expense_id == uuid.UUID(gone["id"]))
    assert db.scalar(shares) == 0
    assert balances(client, SARA, gid) == {sara: 200, jonas: -200}


def test_balances_sum_to_zero_after_every_create_edit_and_delete(client, db):
    rng = random.Random(23)
    toks = [token(user_metadata={"name": f"P{i}"}) for i in range(5)]
    gid, ids = setup_group(client, db, *toks)
    live: dict[str, dict] = {}
    for _ in range(60):
        action = rng.choice(["create", "create", "edit", "delete"]) if live else "create"
        people = rng.sample(ids, rng.randint(1, len(ids)))
        amount = rng.randint(1, 50_000)
        kind = rng.random()
        if kind < 0.35:
            body = equal(rng.choice(ids), people, amount)
        elif kind < 0.7:
            weights = {p: rng.choice([1, 2, 3, rng.randint(1, 10000)]) for p in people}
            body = by_shares(rng.choice(ids), weights, amount)
        else:
            cuts = sorted(rng.randint(0, amount) for _ in people[1:])
            parts = [b - a for a, b in zip([0, *cuts], [*cuts, amount], strict=True)]
            body = exact(rng.choice(ids), dict(zip(people, parts, strict=True)), amount)
        tok = rng.choice(toks)
        if action == "create":
            expense = created(client, tok, gid, body)
            live[expense["id"]] = expense
        elif action == "edit":
            eid = rng.choice(list(live))
            response = client.put(f"/groups/{gid}/expenses/{eid}", json=body, headers=bearer(tok))
            assert response.status_code == 200, response.text
            live[eid] = response.json()
        else:
            eid = rng.choice(list(live))
            response = client.delete(f"/groups/{gid}/expenses/{eid}", headers=bearer(tok))
            assert response.status_code == 204
            del live[eid]

        expected = dict.fromkeys(ids, 0)
        for expense in live.values():
            assert sum(s["amount_cents"] for s in expense["shares"]) == expense["amount_cents"]
            expected[uuid.UUID(expense["paid_by"]["id"])] += expense["amount_cents"]
            for share in expense["shares"]:
                expected[uuid.UUID(share["user"]["id"])] -= share["amount_cents"]
        assert balances(client, toks[0], gid) == expected


def real_client(monkeypatch) -> TestClient:
    """Real sessions that really commit (no rolled-back test transaction)."""
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks
    return TestClient(app)


def remove_users_and_their_groups(*user_ids) -> None:
    app.dependency_overrides.clear()
    with SessionLocal() as session:
        gids = session.scalars(
            select(GroupMember.group_id).where(GroupMember.user_id.in_(user_ids))
        ).all()
        session.execute(delete(Invite).where(Invite.group_id.in_(gids)))
        session.execute(delete(Settlement).where(Settlement.group_id.in_(gids)))
        session.execute(delete(BankAccount).where(BankAccount.user_id.in_(user_ids)))
        session.execute(delete(Expense).where(Expense.group_id.in_(gids)))  # shares cascade
        session.execute(delete(GroupMember).where(GroupMember.group_id.in_(gids)))
        session.execute(delete(Group).where(Group.id.in_(gids)))
        session.execute(delete(User).where(User.id.in_(user_ids)))
        session.commit()


def fail_on(prefix: str):
    def listener(conn, cursor, statement, *args):
        if statement.lstrip().upper().startswith(prefix):
            raise RuntimeError("planted failure")

    return listener


def test_expense_and_shares_are_saved_and_replaced_in_one_transaction(migrated, monkeypatch):
    sub = uuid.uuid4()
    tok = token(sub=str(sub))
    client = real_client(monkeypatch)
    try:
        gid = create_group(client, tok)["id"]
        failing = fail_on("INSERT INTO EXPENSE_SHARES")
        event.listen(engine, "before_cursor_execute", failing)
        try:
            assert post(client, tok, gid, equal(sub, [sub], 700)).status_code == 500
            with SessionLocal() as session:  # no expense without its shares
                no_expense = select(func.count()).where(Expense.group_id == uuid.UUID(gid))
                assert session.scalar(no_expense) == 0
        finally:
            event.remove(engine, "before_cursor_execute", failing)

        expense = created(client, tok, gid, equal(sub, [sub], 700))
        event.listen(engine, "before_cursor_execute", failing)
        try:
            url = f"/groups/{gid}/expenses/{expense['id']}"
            assert (
                client.put(url, json=equal(sub, [sub], 900), headers=bearer(tok)).status_code == 500
            )
        finally:
            event.remove(engine, "before_cursor_execute", failing)
        items = client.get(f"/groups/{gid}/expenses", headers=bearer(tok)).json()["items"]
        assert items == [expense]  # the old version, shares and all
    finally:
        remove_users_and_their_groups(sub)


def test_two_edits_of_the_same_expense_at_the_same_moment(migrated, monkeypatch):
    sara, jonas, lea = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    toks = {u: token(sub=str(u)) for u in (sara, jonas, lea)}
    client = real_client(monkeypatch)
    try:
        for tok in toks.values():
            client.get("/me", headers=bearer(tok))
        gid = create_group(client, toks[sara])["id"]
        link = client.post(f"/groups/{gid}/invites", headers=bearer(toks[sara])).json()["token"]
        for u in (jonas, lea):
            client.post(f"/invites/{link}/accept", headers=bearer(toks[u]))
        expense = created(client, toks[sara], gid, equal(sara, [sara, jonas, lea], 900))
        url = f"/groups/{gid}/expenses/{expense['id']}"
        edits = [exact(sara, {sara: 100, jonas: 900}), exact(jonas, {jonas: 300, lea: 500})]

        both_read, seen, results = threading.Barrier(2, timeout=10), threading.local(), []

        def meet_at_the_first_expense_read(conn, cursor, statement, *args):
            # Both requests have checked membership and now read the expense together.
            if "FROM expenses" in statement and not getattr(seen, "done", False):
                seen.done = True
                both_read.wait()

        def edit(body, tok):
            results.append(client.put(url, json=body, headers=bearer(tok)))

        event.listen(engine, "before_cursor_execute", meet_at_the_first_expense_read)
        try:
            threads = [
                threading.Thread(target=edit, args=(edits[0], toks[sara])),
                threading.Thread(target=edit, args=(edits[1], toks[jonas])),
            ]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
        finally:
            event.remove(engine, "before_cursor_execute", meet_at_the_first_expense_read)

        assert [r.status_code for r in results] == [200, 200], [r.text for r in results]
        final = client.get(f"/groups/{gid}/expenses", headers=bearer(toks[sara])).json()["items"]
        assert len(final) == 1
        shares = {uuid.UUID(s["user"]["id"]): s["amount_cents"] for s in final[0]["shares"]}
        # One edit won completely; the shares are never a mix of the two.
        assert shares in ({sara: 100, jonas: 900}, {jonas: 300, lea: 500})
        assert sum(shares.values()) == final[0]["amount_cents"]
        assert sum(balances(client, toks[sara], gid).values()) == 0
    finally:
        remove_users_and_their_groups(sara, jonas, lea)


def count_queries(client, tok, url) -> int:
    statements = []

    def record(conn, cursor, statement, *args):
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", record)
    try:
        assert client.get(url, headers=bearer(tok)).status_code == 200
    finally:
        event.remove(engine, "before_cursor_execute", record)
    return len(statements)


def test_expense_lists_do_not_run_more_queries_for_more_groups_or_expenses(client, db):
    small, (s,) = setup_group(client, db, SARA)
    created(client, SARA, small, equal(s, [s]))
    big_toks = [token() for _ in range(4)]
    big, ids = setup_group(client, db, *big_toks)
    for i in range(12):
        created(client, big_toks[0], big, equal(ids[i % 4], ids, 1000 + i))
    for _ in range(3):
        other, _ = setup_group(client, db, big_toks[0])
        created(client, big_toks[0], other, equal(ids[0], [ids[0]]))
    for small_url, big_url in (
        (f"/groups/{small}/expenses", f"/groups/{big}/expenses"),
        ("/expenses", "/expenses"),
    ):
        assert count_queries(client, SARA, small_url) == count_queries(client, big_toks[0], big_url)


def test_dates_are_calendar_dates(client, db):
    gid, (sara,) = setup_group(client, db, SARA)
    expense = created(client, SARA, gid, equal(sara, [sara], date="2026-02-28"))
    assert date.fromisoformat(expense["date"]) == date(2026, 2, 28)


@pytest.mark.parametrize(
    ("utc_now", "latest_ok"),
    [
        # Berlin, 26 Dec 00:30 local: tomorrow there is 27 Dec.
        (datetime(2026, 12, 25, 23, 30, tzinfo=UTC), "2026-12-27"),
        # Kiritimati (UTC+14), 27 Dec 13:00 local: tomorrow there is 28 Dec.
        (datetime(2026, 12, 26, 23, 0, tzinfo=UTC), "2026-12-28"),
        # Hawaii (UTC-10), 25 Dec 14:00 local: still 26 Dec at the latest.
        (datetime(2026, 12, 26, 0, 0, tzinfo=UTC), "2026-12-27"),
    ],
)
def test_tomorrow_is_allowed_in_every_time_zone(client, db, monkeypatch, utc_now, latest_ok):
    """docs/api.md: not more than 1 day in the future, for wherever the user is."""
    monkeypatch.setattr(expenses_module, "utc_now", lambda: utc_now)
    gid, (sara,) = setup_group(client, db, SARA)
    created(client, SARA, gid, equal(sara, [sara], date=latest_ok))
    too_far = (date.fromisoformat(latest_ok) + timedelta(days=1)).isoformat()
    response = post(client, SARA, gid, equal(sara, [sara], date=too_far))
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == ["date"]


@pytest.mark.parametrize(
    "cursor",
    [
        base64.urlsafe_b64encode(b"[" * 5000).decode(),  # json.loads: RecursionError
        "A" * 5000,
        base64.urlsafe_b64encode(b'["2026-12-20", "2026-12-20T10:00:00", "x"]').decode(),
        base64.urlsafe_b64encode(b'["2026-12-20", "2026-12-20T10:00:00+00:00"]').decode(),
        base64.urlsafe_b64encode(b'{"a": 1, "b": 2, "c": 3}').decode(),
        base64.urlsafe_b64encode(b"\xff\xfe").decode(),
    ],
)
def test_crafted_cursors_are_422_not_500(client, db, cursor):
    gid, _ = setup_group(client, db, SARA)
    for url in (f"/groups/{gid}/expenses", "/expenses"):
        response = client.get(url, params={"cursor": cursor}, headers=bearer(SARA))
        assert response.status_code == 422, response.text
        assert list(response.json()["error"]["fields"]) == ["cursor"]
