"""Invite links (docs/api.md, "Invites")."""

import base64
import hashlib
import threading
import time
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, event, func, select, update

from app.auth import JwksCache, get_jwks
from app.db import SessionLocal, engine
from app.main import app
from app.models import Group, GroupMember, Invite, User
from app.settings import Settings, settings
from tests.test_groups import create_group, user_id
from tests.tokens import KEY, bearer, jwk_set, token

SARA, JONAS, LEA = (token(user_metadata={"name": n}) for n in ("Sara", "Jonas", "Lea"))


def invite(client, group_id, tok=SARA) -> dict:
    response = client.post(f"/groups/{group_id}/invites", headers=bearer(tok))
    assert response.status_code == 201, response.text
    return response.json()


def is_group_lock(statement: str) -> bool:
    flat = " ".join(statement.upper().split())
    return "FROM GROUPS" in flat and flat.endswith("FOR UPDATE")


def accept(client, link, tok):
    return client.post(f"/invites/{link}/accept", headers=bearer(tok))


def parse(timestamp: str) -> datetime:
    return datetime.fromisoformat(timestamp.replace("Z", "+00:00"))


def test_invite_link_has_a_random_token_and_expires_in_7_days(client, db, monkeypatch):
    monkeypatch.setattr(settings, "web_app_url", "https://quittie.example/")
    group = create_group(client, SARA)
    before = datetime.now(UTC)
    body = invite(client, group["id"])

    assert set(body) == {"token", "url", "expires_at"}
    tok = body["token"]
    assert len(base64.urlsafe_b64decode(tok + "=" * (-len(tok) % 4))) * 8 >= 128
    assert body["url"] == f"https://quittie.example/join/{tok}"
    assert body["expires_at"].endswith("Z")
    expires = parse(body["expires_at"])
    assert before + timedelta(days=7) - timedelta(seconds=5) <= expires
    assert expires <= datetime.now(UTC) + timedelta(days=7)


def test_only_the_sha256_of_the_token_is_stored(client, db):
    group = create_group(client, SARA)
    tok = invite(client, group["id"])["token"]
    row = db.scalars(select(Invite).where(Invite.group_id == uuid.UUID(group["id"]))).one()
    assert row.token_hash == hashlib.sha256(tok.encode()).digest()
    stored = " ".join(str(getattr(row, c.key)) for c in Invite.__table__.columns)
    assert tok not in stored


def test_every_invite_is_a_new_link_and_older_ones_keep_working(client):
    group = create_group(client, SARA)
    first, second = invite(client, group["id"]), invite(client, group["id"])
    assert first["token"] != second["token"]
    for link in (first, second):
        assert client.get(f"/invites/{link['token']}").status_code == 200


def test_web_app_url_defaults_to_the_dev_server():
    assert Settings.model_fields["web_app_url"].default == "http://localhost:3000"


def test_invite_page_needs_no_login_and_shows_only_name_emoji_and_count(client, db):
    group = create_group(client, SARA, name="Flat 4B", emoji="🏠")
    link = invite(client, group["id"])
    db.add(GroupMember(group_id=uuid.UUID(group["id"]), user_id=user_id(client, JONAS)))
    db.flush()
    for headers in ({}, bearer("not.a.token")):
        response = client.get(f"/invites/{link['token']}", headers=headers)
        assert response.status_code == 200
        assert response.json() == {
            "group": {"name": "Flat 4B", "emoji": "🏠", "member_count": 2},
            "expires_at": link["expires_at"],
        }
        assert response.headers["cache-control"] == "no-store"  # the URL holds the token


def test_only_members_can_make_invites(client):
    group = create_group(client, SARA)
    user_id(client, JONAS)
    for gid in (group["id"], str(uuid.uuid4()), "not-a-uuid"):
        response = client.post(f"/groups/{gid}/invites", headers=bearer(JONAS))
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "not_found"


@pytest.mark.parametrize("headers", [{}, bearer(token(aud="anon"))])
def test_making_and_accepting_invites_need_a_login(client, headers):
    for path in (f"/groups/{uuid.uuid4()}/invites", "/invites/abc/accept"):
        response = client.post(path, headers=headers)
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "not_authenticated"


@pytest.mark.parametrize("tok", ["unknown", "x" * 43, "a" * 500, "%00"])
def test_unknown_token_is_404(client, tok):
    for response in (
        client.get(f"/invites/{tok}"),
        client.post(f"/invites/{tok}/accept", headers=bearer(JONAS)),
    ):
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "invite_not_found"


def test_expired_token_is_410_and_nobody_joins(client, db):
    group = create_group(client, SARA)
    link = invite(client, group["id"])
    db.execute(update(Invite).values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
    for response in (
        client.get(f"/invites/{link['token']}"),
        client.post(f"/invites/{link['token']}/accept", headers=bearer(JONAS)),
    ):
        assert response.status_code == 410
        assert response.json()["error"]["code"] == "invite_expired"
    members = select(func.count()).where(GroupMember.group_id == uuid.UUID(group["id"]))
    assert db.scalar(members) == 1


def test_accepting_joins_the_group_and_the_link_works_many_times(client, db):
    group = create_group(client, SARA)
    link = invite(client, group["id"])
    for tok in (JONAS, LEA):
        response = client.post(f"/invites/{link['token']}/accept", headers=bearer(tok))
        assert response.status_code == 200
        assert response.json() == {"group_id": group["id"]}
        assert response.headers["cache-control"] == "no-store"
        assert client.get(f"/groups/{group['id']}", headers=bearer(tok)).status_code == 200
    names = [
        m["name"]
        for m in client.get(f"/groups/{group['id']}", headers=bearer(SARA)).json()["members"]
    ]
    assert names == ["Jonas", "Lea", "Sara"]


def test_accepting_again_changes_nothing(client, db):
    group = create_group(client, SARA)
    link = invite(client, group["id"])
    for tok in (SARA, JONAS, JONAS):
        response = client.post(f"/invites/{link['token']}/accept", headers=bearer(tok))
        assert response.status_code == 200
        assert response.json() == {"group_id": group["id"]}
    members = select(func.count()).where(GroupMember.group_id == uuid.UUID(group["id"]))
    assert db.scalar(members) == 2


def test_two_accepts_at_the_same_moment_add_the_member_once(migrated, monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks  # real sessions, really committed
    sara, jonas = uuid.uuid4(), uuid.uuid4()
    sara_tok, jonas_tok = token(sub=str(sara)), token(sub=str(jonas))
    client = TestClient(app)
    both_inserting = threading.Barrier(2, timeout=10)
    results = []

    def wait_for_the_other(conn, cursor, statement, *args):
        # Both requests have found the invite and now lock the group at the same moment.
        if is_group_lock(statement):
            both_inserting.wait()

    def accept(tok):
        results.append(client.post(f"/invites/{link}/accept", headers=bearer(tok)))

    try:
        client.get("/me", headers=bearer(jonas_tok))
        group = create_group(client, sara_tok)["id"]
        link = invite(client, group, sara_tok)["token"]
        event.listen(engine, "before_cursor_execute", wait_for_the_other)
        try:
            threads = [threading.Thread(target=accept, args=(jonas_tok,)) for _ in range(2)]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
        finally:
            event.remove(engine, "before_cursor_execute", wait_for_the_other)
        assert [(r.status_code, r.json()) for r in results] == [(200, {"group_id": group})] * 2
        with SessionLocal() as session:
            joined = select(func.count()).where(
                GroupMember.group_id == uuid.UUID(group), GroupMember.user_id == jonas
            )
            assert session.scalar(joined) == 1
    finally:
        app.dependency_overrides.clear()
        with SessionLocal() as session:
            mine = select(Group.id).join(GroupMember).where(GroupMember.user_id == sara)
            gids = session.scalars(mine).all()
            session.execute(delete(Invite).where(Invite.group_id.in_(gids)))
            session.execute(delete(GroupMember).where(GroupMember.group_id.in_(gids)))
            session.execute(delete(Group).where(Group.id.in_(gids)))
            session.execute(delete(User).where(User.id.in_([sara, jonas])))
            session.commit()


# --- at most MAX_GROUP_MEMBERS members (issue #34) ---


def test_at_most_50_members_by_default():
    assert Settings.model_fields["max_group_members"].default == 50


def test_joining_a_full_group_is_409_group_full(client, db, monkeypatch):
    monkeypatch.setattr(settings, "max_group_members", 3)
    group = create_group(client, SARA)
    link = invite(client, group["id"])["token"]
    for tok in (JONAS, LEA):
        assert accept(client, link, tok).status_code == 200
    response = accept(client, link, token(user_metadata={"name": "Ben"}))
    assert response.status_code == 409
    assert response.json() == {
        "error": {
            "code": "group_full",
            "message": "This group is full: a group can have at most 3 members.",
        }
    }
    members = select(func.count()).where(GroupMember.group_id == uuid.UUID(group["id"]))
    assert db.scalar(members) == 3


def test_a_member_who_opens_the_link_again_still_gets_the_normal_answer(client, monkeypatch):
    monkeypatch.setattr(settings, "max_group_members", 2)
    group = create_group(client, SARA)
    link = invite(client, group["id"])["token"]
    assert accept(client, link, JONAS).status_code == 200  # now full
    for tok in (JONAS, SARA):
        response = accept(client, link, tok)
        assert response.status_code == 200
        assert response.json() == {"group_id": group["id"]}


def test_a_group_already_over_the_limit_keeps_working(client, db, monkeypatch):
    group = create_group(client, SARA)
    link = invite(client, group["id"])["token"]
    for tok in (JONAS, LEA):
        accept(client, link, tok)
    monkeypatch.setattr(settings, "max_group_members", 2)  # lowered later: 3 > 2
    gid = group["id"]
    assert client.get(f"/groups/{gid}", headers=bearer(LEA)).status_code == 200
    lea = user_id(client, LEA)
    expense = {
        "title": "Pizza",
        "amount_cents": 3000,
        "date": "2026-12-20",
        "paid_by_id": str(lea),
        "split": {"type": "equal", "participant_ids": [str(lea)]},
    }
    response = client.post(f"/groups/{gid}/expenses", json=expense, headers=bearer(LEA))
    assert response.status_code == 201, response.text
    assert invite(client, gid, LEA)["token"]
    assert accept(client, link, JONAS).status_code == 200  # already a member
    assert accept(client, link, token()).status_code == 409  # only new joins are refused


def test_two_people_cannot_both_take_the_last_place(migrated, monkeypatch):
    """Two real requests in parallel, each with its own connection and transaction."""
    monkeypatch.setattr(settings, "supabase_url", "https://test.supabase.co")
    monkeypatch.setattr(settings, "max_group_members", 2)
    jwks = JwksCache(fetch=lambda: jwk_set((KEY, "k1")))
    app.dependency_overrides[get_jwks] = lambda: jwks
    sara, jonas, lea = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    toks = {u: token(sub=str(u)) for u in (sara, jonas, lea)}
    client = TestClient(app)
    both_found_it = threading.Barrier(2, timeout=10)
    waited = set()
    results = {}

    def wait_for_the_other(conn, cursor, statement, *args):
        flat = " ".join(statement.upper().split())
        if "FROM INVITES" in flat and threading.get_ident() not in waited:
            waited.add(threading.get_ident())  # only the first lookup, not reloads
            both_found_it.wait()  # both start at the same moment, before any lock

    def slow_count(conn, cursor, statement, *args):
        flat = " ".join(statement.upper().split())
        if flat.startswith("SELECT COUNT(*)") and "GROUP_MEMBERS" in flat:
            time.sleep(0.5)  # without the lock, both would count 1 member here

    def join(u):
        results[u] = accept(client, link, toks[u])

    try:
        for u in (jonas, lea):
            client.get("/me", headers=bearer(toks[u]))
        group = create_group(client, toks[sara])["id"]
        link = invite(client, group, toks[sara])["token"]
        event.listen(engine, "before_cursor_execute", wait_for_the_other)
        event.listen(engine, "after_cursor_execute", slow_count)
        try:
            threads = [threading.Thread(target=join, args=(u,)) for u in (jonas, lea)]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
        finally:
            event.remove(engine, "before_cursor_execute", wait_for_the_other)
            event.remove(engine, "after_cursor_execute", slow_count)
        assert sorted(r.status_code for r in results.values()) == [200, 409]
        with SessionLocal() as session:
            count = select(func.count()).where(GroupMember.group_id == uuid.UUID(group))
            assert session.scalar(count) == 2
    finally:
        app.dependency_overrides.clear()
        with SessionLocal() as session:
            mine = select(Group.id).join(GroupMember).where(GroupMember.user_id == sara)
            gids = session.scalars(mine).all()
            session.execute(delete(Invite).where(Invite.group_id.in_(gids)))
            session.execute(delete(GroupMember).where(GroupMember.group_id.in_(gids)))
            session.execute(delete(Group).where(Group.id.in_(gids)))
            session.execute(delete(User).where(User.id.in_([sara, jonas, lea])))
            session.commit()
