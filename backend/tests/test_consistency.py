"""Reads stay consistent while others write (code review of the expenses PR).

Under READ COMMITTED every SQL statement sees the data as of its own start. These tests
commit a change from another connection before *every* statement of a request, so a
request that reads related rows in separate statements would see them out of step.
"""

import threading
import uuid
from datetime import date

from sqlalchemy import delete, event, select

from app.db import SessionLocal, engine
from app.models import Expense, ExpenseShare, GroupMember, User
from tests.test_expenses import (
    created,
    exact,
    real_client,
    remove_users_and_their_groups,
)
from tests.test_groups import create_group
from tests.tokens import bearer, token


class EveryStatement:
    """Runs `change` in its own committed transaction before each statement of a request."""

    def __init__(self, change):
        self.change, self.busy, self.count = change, threading.local(), 0

    def __call__(self, conn, cursor, statement, *args):
        if getattr(self.busy, "on", False):
            return  # the change's own statements
        self.busy.on = True
        try:
            with SessionLocal() as session:
                self.change(session)
                session.commit()
            self.count += 1
        finally:
            self.busy.on = False

    def __enter__(self):
        event.listen(engine, "before_cursor_execute", self)
        return self

    def __exit__(self, *exc):
        event.remove(engine, "before_cursor_execute", self)


def test_balances_stay_whole_while_members_join_and_add_expenses(migrated, monkeypatch):
    sara = uuid.uuid4()
    tok = token(sub=str(sara))
    client = real_client(monkeypatch)
    newcomers: list[uuid.UUID] = []
    try:
        gid = uuid.UUID(create_group(client, tok)["id"])

        def newcomer_joins_and_pays(session):
            new = uuid.uuid4()
            newcomers.append(new)
            session.add(User(id=new, name="Newcomer"))
            session.flush()
            session.add(GroupMember(group_id=gid, user_id=new))
            session.flush()
            expense = Expense(
                group_id=gid,
                title="Pizza",
                amount_cents=2,
                date=date(2026, 12, 20),
                paid_by_id=new,
                split_type="exact",
                created_by_id=new,
            )
            session.add(expense)
            session.flush()
            for member in (new, sara):
                session.add(
                    ExpenseShare(
                        expense_id=expense.id, user_id=member, group_id=gid, amount_cents=1
                    )
                )

        client.get("/me", headers=bearer(tok))
        for url in (f"/groups/{gid}/balances", f"/groups/{gid}", "/groups", "/dashboard"):
            with EveryStatement(newcomer_joins_and_pays) as changes:
                response = client.get(url, headers=bearer(tok))
            assert changes.count > 1
            assert response.status_code == 200, (url, response.text)
        items = client.get(f"/groups/{gid}/balances", headers=bearer(tok)).json()["items"]
        assert sum(i["balance_cents"] for i in items) == 0
    finally:
        remove_users_and_their_groups(sara)
        with SessionLocal() as session:
            session.execute(delete(User).where(User.id.in_(newcomers)))
            session.commit()


def test_expense_lists_never_mix_two_versions_of_an_expense(migrated, monkeypatch):
    sara, jonas = uuid.uuid4(), uuid.uuid4()
    toks = {u: token(sub=str(u)) for u in (sara, jonas)}
    client = real_client(monkeypatch)
    try:
        for tok in toks.values():
            client.get("/me", headers=bearer(tok))
        gid = create_group(client, toks[sara])["id"]
        link = client.post(f"/groups/{gid}/invites", headers=bearer(toks[sara])).json()["token"]
        client.post(f"/invites/{link}/accept", headers=bearer(toks[jonas]))
        expense = created(client, toks[sara], gid, exact(sara, {sara: 500, jonas: 500}))
        eid = uuid.UUID(expense["id"])

        def someone_edits_it(session):
            row = session.scalars(select(Expense).where(Expense.id == eid).with_for_update()).one()
            row.amount_cents += 1
            session.execute(delete(ExpenseShare).where(ExpenseShare.expense_id == eid))
            session.flush()
            session.add_all(
                [
                    ExpenseShare(
                        expense_id=eid, user_id=sara, group_id=row.group_id, amount_cents=1
                    ),
                    ExpenseShare(
                        expense_id=eid,
                        user_id=jonas,
                        group_id=row.group_id,
                        amount_cents=row.amount_cents - 1,
                    ),
                ]
            )

        for url in (f"/groups/{gid}/expenses", "/expenses", "/dashboard"):
            with EveryStatement(someone_edits_it) as changes:
                response = client.get(url, headers=bearer(toks[sara]))
            assert changes.count > 1
            assert response.status_code == 200, (url, response.text)
            body = response.json()
            items = body["recent_expenses"] if url == "/dashboard" else body["items"]
            for item in items:
                assert sum(s["amount_cents"] for s in item["shares"]) == item["amount_cents"]
    finally:
        remove_users_and_their_groups(sara, jonas)
