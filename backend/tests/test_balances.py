"""Balances, suggested transfers and the dashboard (docs/api.md)."""

import random
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import update

from app.debts import simplify_debts
from app.models import Group, User
from tests.test_expenses import count_queries, created, equal, exact, setup_group
from tests.test_groups import add_member, user_id
from tests.tokens import bearer, token

SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))


def person(uid, name) -> dict:
    return {"id": str(uid), "name": name}


def get(client, tok, url) -> dict:
    response = client.get(url, headers=bearer(tok))
    assert response.status_code == 200, response.text
    return response.json()


def test_balances_include_every_member_and_sum_to_zero(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    gone = uuid.uuid4()
    db.add(User(id=gone, name="Deleted user", deleted_at=datetime.now(UTC)))
    db.flush()
    add_member(db, gid, gone)
    created(client, SARA, gid, exact(sara, {jonas: 4000, lea: 250}))

    items = get(client, JONAS, f"/groups/{gid}/balances")["items"]
    assert items == [
        {"user": {"id": str(gone), "name": "Deleted user", "deleted": True}, "balance_cents": 0},
        {"user": person(jonas, "Jonas"), "balance_cents": -4000},
        {"user": person(lea, "Lea"), "balance_cents": -250},
        {"user": person(sara, "Sara"), "balance_cents": 4250},
    ]
    assert sum(i["balance_cents"] for i in items) == 0


def test_transfers_settle_the_group(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    assert get(client, SARA, f"/groups/{gid}/transfers") == {"items": []}
    created(client, SARA, gid, exact(sara, {jonas: 4250}))
    created(client, LEA, gid, exact(lea, {jonas: 500, sara: 500}))
    # Balances: Sara +3750, Jonas -4750, Lea +1000. Sorted by (from, to) id.
    expected = sorted(
        [
            {
                "from_user": person(jonas, "Jonas"),
                "to_user": person(sara, "Sara"),
                "amount_cents": 3750,
            },
            {
                "from_user": person(jonas, "Jonas"),
                "to_user": person(lea, "Lea"),
                "amount_cents": 1000,
            },
        ],
        key=lambda t: t["to_user"]["id"],
    )
    assert get(client, LEA, f"/groups/{gid}/transfers") == {"items": expected}


def test_transfers_for_a_group_of_6_with_many_expenses(client, db):
    """Issue #28: the fewest transfers, and after them every balance is 0."""
    rng = random.Random(28)
    toks = [token(user_metadata={"name": f"P{i}"}) for i in range(6)]
    gid, ids = setup_group(client, db, *toks)
    for _ in range(40):
        people = rng.sample(ids, rng.randint(1, 6))
        created(
            client, rng.choice(toks), gid, equal(rng.choice(ids), people, rng.randint(1, 30_000))
        )

    balances = {
        uuid.UUID(i["user"]["id"]): i["balance_cents"]
        for i in get(client, toks[0], f"/groups/{gid}/balances")["items"]
    }
    transfers = get(client, toks[0], f"/groups/{gid}/transfers")["items"]
    assert len(transfers) == len(simplify_debts(balances)) <= 5
    left = dict(balances)
    for t in transfers:
        assert t["amount_cents"] > 0
        left[uuid.UUID(t["from_user"]["id"])] += t["amount_cents"]
        left[uuid.UUID(t["to_user"]["id"])] -= t["amount_cents"]
    assert set(left.values()) == {0}
    assert get(client, toks[3], f"/groups/{gid}/transfers") == {"items": transfers}


@pytest.mark.parametrize("what", ["balances", "transfers"])
def test_not_a_member_and_unknown_group_give_the_same_404(client, db, what):
    gid, _ = setup_group(client, db, SARA)
    user_id(client, JONAS)
    responses = [
        client.get(f"/groups/{g}/{what}", headers=bearer(JONAS))
        for g in (gid, str(uuid.uuid4()), "not-a-uuid")
    ]
    assert {r.status_code for r in responses} == {404}
    assert responses[0].json() == responses[1].json() == responses[2].json()


@pytest.mark.parametrize(
    "path", [f"/groups/{uuid.uuid4()}/balances", f"/groups/{uuid.uuid4()}/transfers", "/dashboard"]
)
@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_need_a_login(client, path, headers):
    response = client.get(path, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_dashboard_for_a_new_user(client):
    me = user_id(client, LEA)
    assert get(client, LEA, "/dashboard") == {
        "user": person(me, "Lea"),
        "totals": {"owed_to_you_cents": 0, "you_owe_cents": 0, "net_cents": 0},
        "groups": [],
        "recent_expenses": [],
        "transfers": [],
    }


def test_dashboard_adds_up_your_groups(client, db):
    flat, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    trip, _ = setup_group(client, db, SARA, JONAS)
    theirs, _ = setup_group(client, db, JONAS, LEA)  # Sara isn't in it
    db.execute(
        update(Group)
        .where(Group.id == uuid.UUID(flat))
        .values(created_at=datetime.now(UTC) - timedelta(days=1))
    )
    created(client, SARA, flat, exact(sara, {jonas: 3000, lea: 1250}))
    created(client, JONAS, trip, exact(jonas, {sara: 1820}))
    created(client, JONAS, theirs, exact(jonas, {lea: 999}))
    for day in range(1, 6):
        created(client, SARA, flat, equal(sara, [sara], 100, date=f"2026-12-0{day}"))

    dashboard = get(client, SARA, "/dashboard")
    assert dashboard["user"] == person(sara, "Sara")
    assert dashboard["totals"] == {
        "owed_to_you_cents": 4250,
        "you_owe_cents": 1820,
        "net_cents": 2430,
    }
    assert dashboard["groups"] == get(client, SARA, "/groups")["items"]
    assert [g["id"] for g in dashboard["groups"]] == [trip, flat]
    assert dashboard["recent_expenses"] == get(client, SARA, "/expenses")["items"][:5]
    assert len(dashboard["recent_expenses"]) == 5

    def key(t):
        return t["group"]["id"], t["from_user"]["id"], t["to_user"]["id"]

    assert sorted(dashboard["transfers"], key=key) == sorted(
        [
            {
                "group": {"id": flat, "name": "Flat 4B"},
                "from_user": person(jonas, "Jonas"),
                "to_user": person(sara, "Sara"),
                "amount_cents": 3000,
            },
            {
                "group": {"id": flat, "name": "Flat 4B"},
                "from_user": person(lea, "Lea"),
                "to_user": person(sara, "Sara"),
                "amount_cents": 1250,
            },
            {
                "group": {"id": trip, "name": "Flat 4B"},
                "from_user": person(sara, "Sara"),
                "to_user": person(jonas, "Jonas"),
                "amount_cents": 1820,
            },
        ],
        key=key,
    )


def test_dashboard_transfers_leave_out_the_ones_between_others(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    created(client, JONAS, gid, exact(jonas, {lea: 700}))
    assert get(client, SARA, "/dashboard")["transfers"] == []
    assert len(get(client, LEA, "/dashboard")["transfers"]) == 1


def test_dashboard_and_balances_do_not_run_more_queries_for_more_groups(client, db):
    small, (s,) = setup_group(client, db, SARA)
    created(client, SARA, small, equal(s, [s]))
    toks = [token() for _ in range(4)]
    big, ids = setup_group(client, db, *toks)
    for i in range(10):
        created(client, toks[i % 4], big, equal(ids[i % 4], ids, 1000 + i))
    for _ in range(4):
        other, _ = setup_group(client, db, *toks)
        created(client, toks[0], other, exact(ids[0], {ids[1]: 300, ids[2]: 200}))
    assert count_queries(client, SARA, "/dashboard") == count_queries(client, toks[0], "/dashboard")
    for what in ("balances", "transfers"):
        assert count_queries(client, SARA, f"/groups/{small}/{what}") == count_queries(
            client, toks[0], f"/groups/{big}/{what}"
        )
