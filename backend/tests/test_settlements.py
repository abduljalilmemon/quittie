"""Settlements and how they count in every balance (docs/api.md, "Settle-up")."""

import threading
import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy import event, func, select

from app.db import SessionLocal, engine
from app.models import Settlement, User
from app.money import MAX_AMOUNT_CENTS
from tests.test_expenses import (
    balances,
    count_queries,
    created,
    exact,
    real_client,
    remove_users_and_their_groups,
    setup_group,
)
from tests.test_groups import add_member, create_group, user_id
from tests.tokens import bearer, token

SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))


def pay(from_id, to_id, amount=4250, method="girocode") -> dict:
    return {
        "from_user_id": str(from_id),
        "to_user_id": str(to_id),
        "amount_cents": amount,
        "method": method,
    }


def record(client, tok, gid, body):
    return client.post(f"/groups/{gid}/settlements", json=body, headers=bearer(tok))


def recorded(client, tok, gid, body) -> dict:
    response = record(client, tok, gid, body)
    assert response.status_code == 201, response.text
    return response.json()


def test_the_payer_records_a_settlement(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    settlement = recorded(client, JONAS, gid, pay(jonas, sara))
    assert settlement == {
        "id": settlement["id"],
        "from_user": {"id": str(jonas), "name": "Jonas"},
        "to_user": {"id": str(sara), "name": "Sara"},
        "amount_cents": 4250,
        "method": "girocode",
        "created_by": {"id": str(jonas), "name": "Jonas"},
        "created_at": settlement["created_at"],
    }
    assert settlement["created_at"].endswith("Z")


@pytest.mark.parametrize("method", ["girocode", "paypal", "cash", "other"])
def test_either_side_can_record_it_with_any_method(client, db, method):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    settlement = recorded(client, SARA, gid, pay(jonas, sara, 500, method))  # e.g. cash
    assert settlement["created_by"]["name"] == "Sara"
    assert settlement["method"] == method


def test_settlements_count_in_every_balance(client, db):
    gid, (sara, jonas, lea) = setup_group(client, db, SARA, JONAS, LEA)
    created(client, SARA, gid, exact(sara, {jonas: 4000, lea: 250}))
    recorded(client, JONAS, gid, pay(jonas, sara, 1500))
    expected = {sara: 2750, jonas: -2500, lea: -250}
    assert balances(client, SARA, gid) == expected

    detail = client.get(f"/groups/{gid}", headers=bearer(JONAS)).json()
    assert {uuid.UUID(m["id"]): m["balance_cents"] for m in detail["members"]} == expected
    assert detail["your_balance_cents"] == -2500
    assert (
        client.get("/groups", headers=bearer(LEA)).json()["items"][0]["your_balance_cents"] == -250
    )
    transfers = client.get(f"/groups/{gid}/transfers", headers=bearer(SARA)).json()["items"]
    assert sorted((t["from_user"]["id"], t["amount_cents"]) for t in transfers) == sorted(
        [(str(jonas), 2500), (str(lea), 250)]
    )
    dashboard = client.get("/dashboard", headers=bearer(SARA)).json()
    assert dashboard["totals"] == {"owed_to_you_cents": 2750, "you_owe_cents": 0, "net_cents": 2750}


def test_paying_more_than_owed_turns_the_balance_around(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    created(client, SARA, gid, exact(sara, {jonas: 1000}))
    recorded(client, JONAS, gid, pay(jonas, sara, 1500))
    assert balances(client, SARA, gid) == {sara: -500, jonas: 500}


def test_a_deleted_user_can_still_be_the_other_side(client, db):
    gid, (sara,) = setup_group(client, db, SARA)
    gone = uuid.uuid4()
    db.add(User(id=gone, name="Deleted user", deleted_at=datetime.now(UTC)))
    db.flush()
    add_member(db, gid, gone)
    settlement = recorded(client, SARA, gid, pay(sara, gone, 300, "cash"))
    assert settlement["to_user"] == {"id": str(gone), "name": "Deleted user", "deleted": True}


def test_only_the_two_sides_may_record_it(client, db):
    gid, (sara, jonas, _) = setup_group(client, db, SARA, JONAS, LEA)
    response = record(client, LEA, gid, pay(jonas, sara))
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"
    assert db.scalar(select(func.count()).where(Settlement.group_id == uuid.UUID(gid))) == 0


def test_bad_settlements_are_422(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    outsider = user_id(client, LEA)
    cases = [
        (pay(sara, sara), "to_user_id"),
        (pay(sara, outsider), "to_user_id"),
        (pay(outsider, sara), "from_user_id"),
        ({**pay(jonas, sara), "amount_cents": 0}, "amount_cents"),
        ({**pay(jonas, sara), "amount_cents": 12.5}, "amount_cents"),
        ({**pay(jonas, sara), "amount_cents": "4250"}, "amount_cents"),
        ({**pay(jonas, sara), "amount_cents": MAX_AMOUNT_CENTS + 1}, "amount_cents"),
        ({**pay(jonas, sara), "method": "bitcoin"}, "method"),
        ({**pay(jonas, sara), "created_by_id": str(jonas)}, "created_by_id"),
        ({k: v for k, v in pay(jonas, sara).items() if k != "to_user_id"}, "to_user_id"),
    ]
    for body, field in cases:
        response = record(client, SARA, gid, body)
        assert response.status_code == 422, (body, response.text)
        assert list(response.json()["error"]["fields"]) == [field], body


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/groups/{g}/settlements"),
        ("GET", "/groups/{g}/settlements"),
        ("DELETE", "/groups/{g}/settlements/{s}"),
    ],
)
def test_not_a_member_unknown_group_and_other_groups_settlement_give_the_same_404(
    client, db, method, path
):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    mine = recorded(client, SARA, gid, pay(jonas, sara))
    other_gid, (lea,) = setup_group(client, db, LEA)
    cases = [(LEA, gid, mine["id"]), (SARA, str(uuid.uuid4()), mine["id"]), (SARA, "x", mine["id"])]
    if "{s}" in path:
        add_member(db, other_gid, sara)
        theirs = recorded(client, LEA, other_gid, pay(lea, sara, 100))
        cases += [(SARA, gid, theirs["id"]), (SARA, gid, str(uuid.uuid4())), (SARA, gid, "x")]
    responses = [
        client.request(method, path.format(g=g, s=s), json=pay(sara, jonas), headers=bearer(tok))
        for tok, g, s in cases
    ]
    assert {r.status_code for r in responses} == {404}
    assert all(r.json() == responses[0].json() for r in responses)


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/groups/{g}/settlements"),
        ("GET", "/groups/{g}/settlements"),
        ("DELETE", "/groups/{g}/settlements/{g}"),
    ],
)
@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_need_a_login(client, method, path, headers):
    response = client.request(method, path.format(g=uuid.uuid4()), json={}, headers=headers)
    assert response.status_code == 401


def test_list_is_newest_first_and_paged(client, db):
    gid, (sara, jonas) = setup_group(client, db, SARA, JONAS)
    made = [recorded(client, SARA, gid, pay(jonas, sara, 100 + i)) for i in range(5)]
    everything = client.get(f"/groups/{gid}/settlements", headers=bearer(JONAS)).json()
    assert everything["next_cursor"] is None
    items = everything["items"]
    assert sorted(i["id"] for i in items) == sorted(m["id"] for m in made)
    assert items == sorted(items, key=lambda i: (i["created_at"], i["id"]), reverse=True)
    assert items[0] in made

    seen, cursor = [], None
    while True:
        params = {"limit": 2, **({"cursor": cursor} if cursor else {})}
        page = client.get(f"/groups/{gid}/settlements", params=params, headers=bearer(SARA)).json()
        assert len(page["items"]) <= 2
        seen += [i["id"] for i in page["items"]]
        if (cursor := page["next_cursor"]) is None:
            break
    assert seen == [i["id"] for i in items]
    for params in ({"limit": 0}, {"limit": 101}, {"cursor": "nonsense"}):
        bad = client.get(f"/groups/{gid}/settlements", params=params, headers=bearer(SARA))
        assert bad.status_code == 422


def test_either_side_may_delete_a_settlement_others_may_not(client, db):
    gid, (sara, jonas, _) = setup_group(client, db, SARA, JONAS, LEA)
    created(client, SARA, gid, exact(sara, {jonas: 1000}))
    for deleter in (SARA, JONAS):
        settlement = recorded(client, JONAS, gid, pay(jonas, sara, 1000))
        url = f"/groups/{gid}/settlements/{settlement['id']}"
        refused = client.delete(url, headers=bearer(LEA))
        assert refused.status_code == 403
        assert refused.json()["error"]["code"] == "forbidden"
        assert balances(client, SARA, gid) == {sara: 0, jonas: 0, user_id(client, LEA): 0}
        response = client.delete(url, headers=bearer(deleter))
        assert response.status_code == 204
        assert response.content == b""
        assert client.delete(url, headers=bearer(deleter)).status_code == 404
        assert balances(client, SARA, gid)[sara] == 1000


def test_settlement_list_does_not_run_more_queries_for_more_settlements(client, db):
    small, (s, j) = setup_group(client, db, SARA, JONAS)
    recorded(client, SARA, small, pay(j, s))
    toks = [token() for _ in range(3)]
    big, ids = setup_group(client, db, *toks)
    for i in range(9):
        recorded(client, toks[i % 3], big, pay(ids[i % 3], ids[(i + 1) % 3], 100 + i))
    assert count_queries(client, SARA, f"/groups/{small}/settlements") == count_queries(
        client, toks[0], f"/groups/{big}/settlements"
    )


def test_two_settlements_recorded_at_the_same_moment(migrated, monkeypatch):
    sara, jonas = uuid.uuid4(), uuid.uuid4()
    toks = {u: token(sub=str(u)) for u in (sara, jonas)}
    client = real_client(monkeypatch)
    try:
        for tok in toks.values():
            client.get("/me", headers=bearer(tok))
        gid = create_group(client, toks[sara])["id"]
        link = client.post(f"/groups/{gid}/invites", headers=bearer(toks[sara])).json()["token"]
        client.post(f"/invites/{link}/accept", headers=bearer(toks[jonas]))
        created(client, toks[sara], gid, exact(sara, {jonas: 5000}))

        both_inserting, results = threading.Barrier(2, timeout=10), []

        def meet(conn, cursor, statement, *args):
            if statement.lstrip().upper().startswith("INSERT INTO SETTLEMENTS"):
                both_inserting.wait()

        def settle(tok, body):
            results.append(record(client, tok, gid, body))

        event.listen(engine, "before_cursor_execute", meet)
        try:
            threads = [  # both sides record the same cash payment
                threading.Thread(target=settle, args=(toks[jonas], pay(jonas, sara, 2000, "cash"))),
                threading.Thread(target=settle, args=(toks[sara], pay(jonas, sara, 3000, "cash"))),
            ]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
        finally:
            event.remove(engine, "before_cursor_execute", meet)

        assert sorted(r.status_code for r in results) == [201, 201], [r.text for r in results]
        with SessionLocal() as session:
            rows = select(func.count()).where(Settlement.group_id == uuid.UUID(gid))
            assert session.scalar(rows) == 2
        assert balances(client, toks[sara], gid) == {sara: 0, jonas: 0}
    finally:
        remove_users_and_their_groups(sara, jonas)
