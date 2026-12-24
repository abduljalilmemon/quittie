"""Groups: GET/POST /groups, GET/PATCH /groups/{group_id} (docs/api.md, "Groups")."""

import random
import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, event, select, update

from app.auth import JwksCache, get_jwks
from app.db import SessionLocal, engine
from app.main import app
from app.models import Expense, ExpenseShare, Group, GroupMember, User
from app.money import split_equal
from app.settings import settings
from tests.tokens import KEY, bearer, jwk_set, token

SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))


def user_id(client, tok) -> uuid.UUID:
    return uuid.UUID(client.get("/me", headers=bearer(tok)).json()["id"])


def create_group(client, tok, **body) -> dict:
    response = client.post("/groups", json={"name": "Flat 4B", **body}, headers=bearer(tok))
    assert response.status_code == 201, response.text
    return response.json()


def add_member(db, group_id, member_id) -> None:
    db.add(GroupMember(group_id=uuid.UUID(group_id), user_id=member_id))
    db.flush()


def add_expense(db, group_id, paid_by, shares: dict) -> None:
    """Stands in for POST /groups/{id}/expenses, which comes in a later PR."""
    group = uuid.UUID(group_id)
    expense = Expense(
        group_id=group,
        title="Groceries",
        amount_cents=sum(shares.values()),
        date=date(2026, 12, 20),
        paid_by_id=paid_by,
        split_type="exact",
        created_by_id=paid_by,
    )
    db.add(expense)
    db.flush()
    for member, cents in shares.items():
        db.add(
            ExpenseShare(expense_id=expense.id, user_id=member, group_id=group, amount_cents=cents)
        )
    db.flush()


def test_creating_a_group_makes_the_caller_its_first_member(client):
    sara = user_id(client, SARA)
    group = create_group(client, SARA, name="  Flat 4B ", emoji="🏠")
    assert group == {
        "id": group["id"],
        "name": "Flat 4B",
        "emoji": "🏠",
        "created_at": group["created_at"],
        "members": [{"id": str(sara), "name": "Sara", "balance_cents": 0, "deleted": False}],
        "your_balance_cents": 0,
    }
    assert group["created_at"].endswith("Z")
    assert client.get(f"/groups/{group['id']}", headers=bearer(SARA)).json() == group


def test_emoji_defaults_to_people(client):
    assert create_group(client, SARA)["emoji"] == "👥"


@pytest.mark.parametrize("emoji", ["🏳️‍🌈", "🇩🇪", "1️⃣", "👩🏻‍❤️‍💋‍👨🏼"])
def test_emoji_made_of_several_code_points_is_one_emoji(client, emoji):
    assert create_group(client, SARA, emoji=emoji)["emoji"] == emoji


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({}, "name"),
        ({"name": None}, "name"),
        ({"name": ""}, "name"),
        ({"name": "   "}, "name"),
        ({"name": "x" * 51}, "name"),
        ({"name": 42}, "name"),
        ({"name": "Flat\x00 4B"}, "name"),
        ({"name": "Flat", "emoji": "🏠🏠"}, "emoji"),
        ({"name": "Flat", "emoji": "a"}, "emoji"),
        ({"name": "Flat", "emoji": ""}, "emoji"),
        ({"name": "Flat", "emoji": None}, "emoji"),
        ({"name": "Flat", "emoji": "🏠 "}, "emoji"),
        ({"name": "Flat", "owner_id": str(uuid.uuid4())}, "owner_id"),
    ],
)
def test_create_group_rejects_bad_input(client, body, field):
    response = client.post("/groups", json=body, headers=bearer(SARA))
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "validation_error"
    assert list(error["fields"]) == [field]


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/groups"),
        ("POST", "/groups"),
        ("GET", f"/groups/{uuid.uuid4()}"),
        ("PATCH", f"/groups/{uuid.uuid4()}"),
    ],
)
@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_group_endpoints_need_a_login(client, method, path, headers):
    response = client.request(method, path, json={"name": "Flat"}, headers=headers)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_list_shows_only_your_groups_newest_first(client, db):
    jonas = user_id(client, JONAS)
    old = create_group(client, SARA, name="Old", emoji="🏠")
    new = create_group(client, SARA, name="New", emoji="🏖️")
    create_group(client, JONAS, name="Not yours")
    add_member(db, old["id"], jonas)
    # One test transaction gives every row the same created_at, so set them apart.
    db.execute(
        update(Group)
        .where(Group.id == uuid.UUID(old["id"]))
        .values(created_at=datetime.now(UTC) - timedelta(days=1))
    )

    response = client.get("/groups", headers=bearer(SARA))
    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {
                "id": new["id"],
                "name": "New",
                "emoji": "🏖️",
                "member_count": 1,
                "your_balance_cents": 0,
            },
            {
                "id": old["id"],
                "name": "Old",
                "emoji": "🏠",
                "member_count": 2,
                "your_balance_cents": 0,
            },
        ]
    }


def test_list_is_empty_without_groups(client):
    assert client.get("/groups", headers=bearer(LEA)).json() == {"items": []}


@pytest.mark.parametrize("method", ["GET", "PATCH"])
def test_not_a_member_and_unknown_id_give_the_same_404(client, method):
    group = create_group(client, SARA)
    user_id(client, JONAS)
    responses = [
        client.request(method, f"/groups/{gid}", json={"name": "Mine"}, headers=bearer(JONAS))
        for gid in (group["id"], str(uuid.uuid4()), "not-a-uuid")
    ]
    assert [r.status_code for r in responses] == [404, 404, 404]
    assert responses[0].json() == responses[1].json() == responses[2].json()
    assert responses[0].json()["error"]["code"] == "not_found"
    assert client.get(f"/groups/{group['id']}", headers=bearer(SARA)).json()["name"] == "Flat 4B"


def test_patch_changes_name_and_emoji(client):
    group = create_group(client, SARA, emoji="🏠")
    path = f"/groups/{group['id']}"
    response = client.patch(path, json={"name": " Berlin trip "}, headers=bearer(SARA))
    assert response.status_code == 200
    assert (response.json()["name"], response.json()["emoji"]) == ("Berlin trip", "🏠")
    response = client.patch(path, json={"emoji": "🚆"}, headers=bearer(SARA))
    assert (response.json()["name"], response.json()["emoji"]) == ("Berlin trip", "🚆")
    unchanged = client.patch(path, json={}, headers=bearer(SARA))
    assert unchanged.status_code == 200
    assert unchanged.json() == client.get(path, headers=bearer(SARA)).json() == response.json()


def test_any_member_may_patch(client, db):
    group = create_group(client, SARA)
    add_member(db, group["id"], user_id(client, JONAS))
    response = client.patch(f"/groups/{group['id']}", json={"name": "Ours"}, headers=bearer(JONAS))
    assert response.status_code == 200
    assert response.json()["name"] == "Ours"


@pytest.mark.parametrize(
    ("body", "field"),
    [
        ({"name": None}, "name"),
        ({"name": ""}, "name"),
        ({"name": "x" * 51}, "name"),
        ({"emoji": None}, "emoji"),
        ({"emoji": "🏠🏠"}, "emoji"),
        ({"id": str(uuid.uuid4())}, "id"),
    ],
)
def test_patch_rejects_bad_input(client, body, field):
    group = create_group(client, SARA)
    response = client.patch(f"/groups/{group['id']}", json=body, headers=bearer(SARA))
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == [field]


def test_balances_come_from_the_expenses_and_sum_to_zero(client, db):
    sara, jonas, lea = (user_id(client, t) for t in (SARA, JONAS, LEA))
    gone = uuid.uuid4()
    db.add(User(id=gone, name="Deleted user", deleted_at=datetime.now(UTC)))
    group = create_group(client, SARA)
    for member in (jonas, lea, gone):
        add_member(db, group["id"], member)
    add_expense(db, group["id"], sara, {sara: 2500, jonas: 2500, lea: 2500, gone: 2500})
    add_expense(db, group["id"], jonas, {sara: 600, jonas: 400})
    add_expense(db, group["id"], gone, {lea: 300})

    detail = client.get(f"/groups/{group['id']}", headers=bearer(JONAS)).json()
    # Sorted by name: "Deleted user", Jonas, Lea, Sara.
    assert detail["members"] == [
        {"id": str(gone), "name": "Deleted user", "balance_cents": -2200, "deleted": True},
        {"id": str(jonas), "name": "Jonas", "balance_cents": -1900, "deleted": False},
        {"id": str(lea), "name": "Lea", "balance_cents": -2800, "deleted": False},
        {"id": str(sara), "name": "Sara", "balance_cents": 6900, "deleted": False},
    ]
    assert sum(m["balance_cents"] for m in detail["members"]) == 0
    assert detail["your_balance_cents"] == -1900

    summaries = {
        t: client.get("/groups", headers=bearer(t)).json()["items"][0] for t in (SARA, LEA)
    }
    assert summaries[SARA]["your_balance_cents"] == 6900
    assert summaries[LEA]["your_balance_cents"] == -2800
    assert summaries[SARA]["member_count"] == 4


def test_random_groups_always_sum_to_zero(client, db):
    rng = random.Random(24)
    tokens = [token(user_metadata={"name": f"P{i}"}) for i in range(5)]
    ids = [user_id(client, t) for t in tokens]
    for _ in range(5):
        group = create_group(client, tokens[0])
        members = ids[: rng.randint(2, 5)]
        for member in members[1:]:
            add_member(db, group["id"], member)
        for _ in range(rng.randint(1, 8)):
            participants = rng.sample(members, rng.randint(1, len(members)))
            shares = split_equal(rng.randint(1, 100_000), participants)
            add_expense(db, group["id"], rng.choice(members), shares)
        detail = client.get(f"/groups/{group['id']}", headers=bearer(tokens[0])).json()
        assert sum(m["balance_cents"] for m in detail["members"]) == 0
        by_id = {m["id"]: m["balance_cents"] for m in detail["members"]}
        listed = {
            g["id"]: g for g in client.get("/groups", headers=bearer(tokens[0])).json()["items"]
        }
        assert listed[group["id"]]["your_balance_cents"] == by_id[str(ids[0])]


def count_queries(client, tok) -> int:
    statements = []

    def record(conn, cursor, statement, *args):
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", record)
    try:
        assert client.get("/groups", headers=bearer(tok)).status_code == 200
    finally:
        event.remove(engine, "before_cursor_execute", record)
    return len(statements)


def test_group_list_does_not_run_one_query_per_group(client, db):
    one, many = token(), token()
    for tok, groups in ((one, 1), (many, 6)):
        me = user_id(client, tok)
        for _ in range(groups):
            group = create_group(client, tok)
            add_expense(db, group["id"], me, {me: 500})
    assert count_queries(client, one) == count_queries(client, many)


def test_a_failed_first_member_leaves_no_group_behind(migrated, monkeypatch):
    """Creating the group and adding its first member is one transaction."""
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks  # real sessions, really committed
    sub, name = uuid.uuid4(), f"Atomic {uuid.uuid4().hex[:8]}"
    tok = token(sub=str(sub))

    def fail_member_insert(conn, cursor, statement, *args):
        if statement.lstrip().upper().startswith("INSERT INTO GROUP_MEMBERS"):
            raise RuntimeError("member insert failed")

    try:
        client = TestClient(app)
        assert client.get("/me", headers=bearer(tok)).status_code == 200
        event.listen(engine, "before_cursor_execute", fail_member_insert)
        try:
            response = client.post("/groups", json={"name": name}, headers=bearer(tok))
        finally:
            event.remove(engine, "before_cursor_execute", fail_member_insert)
        assert response.status_code == 500
        with SessionLocal() as session:
            assert session.scalars(select(Group).where(Group.name == name)).all() == []
    finally:
        app.dependency_overrides.clear()
        with SessionLocal() as session:
            groups = select(Group.id).where(Group.name == name)
            session.execute(delete(GroupMember).where(GroupMember.group_id.in_(groups)))
            session.execute(delete(Group).where(Group.name == name))
            session.execute(delete(User).where(User.id == sub))
            session.commit()
