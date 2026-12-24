"""Groups: GET/POST /groups, GET/PATCH /groups/{group_id} (docs/api.md, "Groups").

Balances are computed from the expenses in the database with app.money.balances, for
all requested groups at once: a fixed number of queries, however many groups there are.
"""

import uuid
from collections import defaultdict
from collections.abc import Collection
from dataclasses import dataclass
from typing import Annotated

import emoji
from fastapi import APIRouter, Depends, status
from pydantic import AfterValidator, BaseModel, ConfigDict, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import not_found
from app.me import Name
from app.models import Expense, ExpenseShare, Group, GroupMember, Settlement, User
from app.money import ExpenseLine, Payment, balances
from app.schemas import Person, UtcDatetime

router = APIRouter()

DEFAULT_EMOJI = "👥"


def one_emoji(value: str) -> str:
    # The column holds 16 characters; the longest emoji (ZWJ sequences) need 10.
    if len(value) > 16 or not emoji.is_emoji(value):
        raise ValueError("Pick one emoji.")
    return value


Emoji = Annotated[str, AfterValidator(one_emoji)]


class Member(BaseModel):
    id: uuid.UUID
    name: str
    balance_cents: int
    deleted: bool


class GroupDetail(BaseModel):
    id: uuid.UUID
    name: str
    emoji: str
    created_at: UtcDatetime
    members: list[Member]
    your_balance_cents: int


class GroupSummary(BaseModel):
    id: uuid.UUID
    name: str
    emoji: str
    member_count: int
    your_balance_cents: int


class GroupList(BaseModel):
    items: list[GroupSummary]


class GroupCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    emoji: Emoji = DEFAULT_EMOJI


class GroupUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    emoji: Emoji | None = None

    @field_validator("name", "emoji", mode="before")
    @classmethod
    def not_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("Can't be empty.")
        return value


def member_group(session: Session, group_id: str, user: User) -> Group:
    """The group, if the user is a member. Unknown, malformed and not-yours are the same 404."""
    try:
        gid = uuid.UUID(group_id)
    except ValueError:
        raise not_found() from None
    group = session.scalar(
        select(Group)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(Group.id == gid, GroupMember.user_id == user.id)
    )
    if group is None:
        raise not_found()
    return group


@dataclass(frozen=True)
class MemberRow:
    id: uuid.UUID
    name: str
    deleted: bool

    @property
    def person(self) -> Person:
        return Person(id=self.id, name=self.name, deleted=self.deleted)


@dataclass(frozen=True)
class GroupMoney:
    members: list[MemberRow]
    balances: dict[uuid.UUID, int]  # member id -> cents, sums to 0

    def by_name(self) -> list[MemberRow]:
        """Members sorted by name, then id (the order of every member list)."""
        return sorted(self.members, key=lambda m: (m.name.casefold(), str(m.id)))

    def people(self) -> dict[uuid.UUID, Person]:
        return {m.id: m.person for m in self.members}


def group_money(session: Session, group_ids: Collection[uuid.UUID]) -> dict[uuid.UUID, GroupMoney]:
    """Members and balances of these groups, in three queries.

    Others may write between them (each statement sees the data as of its own start),
    so: each expense and its shares come from one statement, and members are read last.
    Members never leave a group, so that later read always holds everyone the expenses
    and settlements name. Each expense and each settlement sums to 0 on its own, so a
    newer one that isn't counted yet never breaks the sum.
    """
    if not group_ids:
        return {}
    expenses: dict[uuid.UUID, tuple[uuid.UUID, uuid.UUID, int]] = {}
    shares: dict[uuid.UUID, dict[uuid.UUID, int]] = defaultdict(dict)
    for expense_id, group_id, paid_by, amount, user_id, cents in session.execute(
        select(
            Expense.id,
            Expense.group_id,
            Expense.paid_by_id,
            Expense.amount_cents,
            ExpenseShare.user_id,
            ExpenseShare.amount_cents,
        )
        .join(ExpenseShare, ExpenseShare.expense_id == Expense.id)
        .where(Expense.group_id.in_(group_ids))
    ):
        expenses[expense_id] = (group_id, paid_by, amount)
        shares[expense_id][user_id] = cents
    lines: dict[uuid.UUID, list[ExpenseLine]] = defaultdict(list)
    for expense_id, (group_id, paid_by, amount) in expenses.items():
        lines[group_id].append(ExpenseLine(paid_by, amount, shares[expense_id]))

    payments: dict[uuid.UUID, list[Payment]] = defaultdict(list)
    for group_id, from_id, to_id, amount in session.execute(
        select(
            Settlement.group_id,
            Settlement.from_user_id,
            Settlement.to_user_id,
            Settlement.amount_cents,
        ).where(Settlement.group_id.in_(group_ids))
    ):
        payments[group_id].append(Payment(from_id, to_id, amount))

    members: dict[uuid.UUID, list[MemberRow]] = defaultdict(list)
    for group_id, user_id, name, deleted_at in session.execute(
        select(GroupMember.group_id, User.id, User.name, User.deleted_at)
        .join(User, User.id == GroupMember.user_id)
        .where(GroupMember.group_id.in_(group_ids))
    ):
        members[group_id].append(MemberRow(user_id, name, deleted_at is not None))

    return {
        gid: GroupMoney(
            members[gid], balances((m.id for m in members[gid]), lines[gid], payments[gid])
        )
        for gid in group_ids
    }


def group_detail(session: Session, group: Group, user: User) -> GroupDetail:
    money = group_money(session, [group.id])[group.id]
    members = money.by_name()
    return GroupDetail(
        id=group.id,
        name=group.name,
        emoji=group.emoji,
        created_at=group.created_at,
        members=[
            Member(id=m.id, name=m.name, balance_cents=money.balances[m.id], deleted=m.deleted)
            for m in members
        ],
        your_balance_cents=money.balances[user.id],
    )


def your_groups(session: Session, user: User) -> tuple[list[Group], dict[uuid.UUID, GroupMoney]]:
    """Your groups, newest first, with their members and balances: four queries in all."""
    groups = session.scalars(
        select(Group)
        .join(GroupMember, GroupMember.group_id == Group.id)
        .where(GroupMember.user_id == user.id)
        .order_by(Group.created_at.desc(), Group.id.desc())
    ).all()
    return list(groups), group_money(session, [g.id for g in groups])


def summaries(groups: list[Group], money: dict[uuid.UUID, GroupMoney], user: User):
    return [
        GroupSummary(
            id=g.id,
            name=g.name,
            emoji=g.emoji,
            member_count=len(money[g.id].members),
            your_balance_cents=money[g.id].balances[user.id],
        )
        for g in groups
    ]


@router.get("/groups")
def list_groups(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> GroupList:
    groups, money = your_groups(session, user)
    return GroupList(items=summaries(groups, money, user))


@router.post("/groups", status_code=status.HTTP_201_CREATED)
def create_group(
    body: GroupCreate,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> GroupDetail:
    # One transaction: if adding the first member fails, the group isn't kept either.
    group = Group(id=uuid.uuid4(), name=body.name, emoji=body.emoji)
    session.add(group)
    session.flush()
    session.add(GroupMember(group_id=group.id, user_id=user.id))
    session.commit()
    return group_detail(session, group, user)


@router.get("/groups/{group_id}")
def get_group(
    group_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> GroupDetail:
    return group_detail(session, member_group(session, group_id, user), user)


@router.patch("/groups/{group_id}")
def patch_group(
    group_id: str,
    body: GroupUpdate,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> GroupDetail:
    group = member_group(session, group_id, user)
    for field in body.model_fields_set:
        setattr(group, field, getattr(body, field))
    session.commit()
    return group_detail(session, group, user)
