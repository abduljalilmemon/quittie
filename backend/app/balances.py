"""Balances, suggested transfers and the dashboard (docs/api.md).

Balances come from app.money.balances (through app.groups.group_money), transfers from
app.debts.simplify_debts: nothing here computes money itself. Each endpoint runs a fixed
number of queries, however many groups or expenses there are.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.debts import simplify_debts
from app.expenses import ExpenseOut, expense_page, in_your_groups
from app.groups import GroupMoney, GroupSummary, group_money, member_group, summaries, your_groups
from app.models import User
from app.schemas import GroupRef, Person

router = APIRouter()

RECENT_EXPENSES = 5


class Balance(BaseModel):
    user: Person
    balance_cents: int


class Balances(BaseModel):
    items: list[Balance]


class Transfer(BaseModel):
    from_user: Person
    to_user: Person
    amount_cents: int


class Transfers(BaseModel):
    items: list[Transfer]


class Totals(BaseModel):
    owed_to_you_cents: int
    you_owe_cents: int
    net_cents: int


class GroupTransfer(Transfer):
    group: GroupRef


class Dashboard(BaseModel):
    user: Person
    totals: Totals
    groups: list[GroupSummary]
    recent_expenses: list[ExpenseOut]
    transfers: list[GroupTransfer]


def transfers(money: GroupMoney) -> list[Transfer]:
    """Same balances, same list: simplify_debts sorts by (from, to) id."""
    people = money.people()
    return [
        Transfer(from_user=people[t.from_id], to_user=people[t.to_id], amount_cents=t.amount_cents)
        for t in simplify_debts(money.balances)
    ]


@router.get("/groups/{group_id}/balances")
def get_balances(
    group_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Balances:
    group = member_group(session, group_id, user)
    money = group_money(session, [group.id])[group.id]
    return Balances(
        items=[Balance(user=m.person, balance_cents=money.balances[m.id]) for m in money.by_name()]
    )


@router.get("/groups/{group_id}/transfers")
def get_transfers(
    group_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Transfers:
    group = member_group(session, group_id, user)
    return Transfers(items=transfers(group_money(session, [group.id])[group.id]))


@router.get("/dashboard")
def get_dashboard(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Dashboard:
    groups, money = your_groups(session, user)
    mine = [money[g.id].balances[user.id] for g in groups]
    owed_to_you = sum(c for c in mine if c > 0)
    you_owe = -sum(c for c in mine if c < 0)
    yours: list[GroupTransfer] = []
    for group in groups:
        for t in transfers(money[group.id]):
            if user.id in (t.from_user.id, t.to_user.id):
                yours.append(
                    GroupTransfer(
                        group=GroupRef(id=group.id, name=group.name),
                        from_user=t.from_user,
                        to_user=t.to_user,
                        amount_cents=t.amount_cents,
                    )
                )
    return Dashboard(
        user=Person(id=user.id, name=user.name),
        totals=Totals(
            owed_to_you_cents=owed_to_you, you_owe_cents=you_owe, net_cents=owed_to_you - you_owe
        ),
        groups=summaries(groups, money, user),
        recent_expenses=expense_page(
            session, user, in_your_groups(user), RECENT_EXPENSES, cursor=None
        ).items,
        transfers=yours,
    )
