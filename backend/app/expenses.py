"""Expenses (docs/api.md, "Expenses").

Shares come from app.money (split_equal, split_exact, split_shares): the split rules live
only there.
An expense and its shares are written in one transaction, and PUT/DELETE lock the
expense row first, so two edits at the same moment run one after the other.

Lists are newest date first, then newest created_at, then id. The cursor holds those
three values of the last item, so a page never repeats or skips an expense, also when
many share a date or a new one is added between two pages.
"""

import uuid
from collections import defaultdict
from collections.abc import Iterable
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import ColumnElement, delete, select, tuple_
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import invalid, not_found
from app.groups import member_group
from app.models import Expense, ExpenseShare, Group, GroupMember, User
from app.money import (
    MAX_AMOUNT_CENTS,
    MAX_WEIGHT,
    SharesDoNotAddUp,
    SplitError,
    split_equal,
    split_exact,
    split_shares,
)
from app.paging import encode_cursor, parse, timestamp
from app.schemas import GroupRef, Person, UtcDatetime

router = APIRouter()

Title = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^\x00-\x1f\x7f]*$"
    ),
]
# strict: 12.5, "1250", 1250.0 and true are rejected, not converted (docs/api.md).
Cents = Annotated[int, Field(strict=True, ge=1, le=MAX_AMOUNT_CENTS)]
ShareCents = Annotated[int, Field(strict=True, ge=0, le=MAX_AMOUNT_CENTS)]
Weight = Annotated[int, Field(strict=True, ge=1, le=MAX_WEIGHT)]
Limit = Annotated[int, Query(ge=1, le=100)]


class EqualSplit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["equal"]
    participant_ids: list[uuid.UUID] = Field(min_length=1)

    @field_validator("participant_ids")
    @classmethod
    def each_once(cls, ids: list[uuid.UUID]) -> list[uuid.UUID]:
        if len(set(ids)) != len(ids):
            raise ValueError("Each participant only once.")
        return ids


class ExactShare(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID
    amount_cents: ShareCents


class ExactSplit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["exact"]
    shares: list[ExactShare] = Field(min_length=1)

    @field_validator("shares")
    @classmethod
    def each_once(cls, shares: list[ExactShare]) -> list[ExactShare]:
        if len({s.user_id for s in shares}) != len(shares):
            raise ValueError("Each participant only once.")
        return shares


class WeightedShare(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID
    weight: Weight


class SharesSplit(BaseModel):
    """Split by whole-number weights. Someone not on the expense is left out, not sent with 0."""

    model_config = ConfigDict(extra="forbid")

    type: Literal["shares"]
    shares: list[WeightedShare] = Field(min_length=1)

    @field_validator("shares")
    @classmethod
    def each_once(cls, shares: list[WeightedShare]) -> list[WeightedShare]:
        if len({s.user_id for s in shares}) != len(shares):
            raise ValueError("Each participant only once.")
        return shares


class ExpenseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title
    amount_cents: Cents
    date: date
    paid_by_id: uuid.UUID
    split: Annotated[EqualSplit | ExactSplit | SharesSplit, Field(discriminator="type")]
    currency: Literal["EUR"] | None = None  # EUR only; not stored

    @field_validator("date", mode="before")
    @classmethod
    def calendar_date_text(cls, value: object) -> object:
        # Pydantic would also turn a number into a date (as a Unix time); only take "2026-12-20".
        if not isinstance(value, str):
            raise ValueError("Must be a date like 2026-12-20.")
        return value

    @field_validator("date")
    @classmethod
    def not_too_far_ahead(cls, value: date) -> date:
        if value > latest_allowed_date():
            raise ValueError("Can't be more than 1 day in the future.")
        return value


def utc_now() -> datetime:
    return datetime.now(UTC)


def latest_allowed_date() -> date:
    """Tomorrow, for the user furthest ahead (UTC+14): the API doesn't know the user's zone."""
    return (utc_now() + timedelta(hours=14)).date() + timedelta(days=1)


class ShareOut(BaseModel):
    user: Person
    amount_cents: int
    weight: int | None  # only for split_type "shares"


class ExpenseOut(BaseModel):
    id: uuid.UUID
    group: GroupRef
    title: str
    amount_cents: int
    date: date
    paid_by: Person
    split_type: str
    shares: list[ShareOut]
    your_net_cents: int
    created_by: Person
    created_at: UtcDatetime


class ExpensePage(BaseModel):
    items: list[ExpenseOut]
    next_cursor: str | None


# --- writing --------------------------------------------------------------------------


def checked_shares(
    session: Session, group: Group, body: ExpenseIn, already_on: set[uuid.UUID]
) -> dict[uuid.UUID, int]:
    """The shares from app.money, after checking everyone is a member who may be on it.

    A deleted user can't be added; on PUT, the ones already on the expense may stay.
    """
    try:
        if isinstance(body.split, EqualSplit):
            shares = split_equal(body.amount_cents, body.split.participant_ids)
        elif isinstance(body.split, SharesSplit):
            shares = split_shares(
                body.amount_cents, ((s.user_id, s.weight) for s in body.split.shares)
            )
        else:
            shares = split_exact(
                body.amount_cents, ((s.user_id, s.amount_cents) for s in body.split.shares)
            )
    except SharesDoNotAddUp:
        raise invalid(
            {"split": "The shares must add up to the total."}, "shares_do_not_add_up"
        ) from None
    except SplitError as error:  # the messages hold no user data
        raise invalid({"split": str(error)}) from None

    deleted = dict(
        session.execute(
            select(GroupMember.user_id, User.deleted_at.is_not(None))
            .join(User, User.id == GroupMember.user_id)
            .where(GroupMember.group_id == group.id)
        ).all()
    )

    def allowed(user_id: uuid.UUID) -> bool:
        return user_id in deleted and (not deleted[user_id] or user_id in already_on)

    fields = {}
    if not allowed(body.paid_by_id):
        fields["paid_by_id"] = "Must be a member of this group (not a deleted user)."
    if not all(allowed(u) for u in shares):
        fields["split"] = "Everyone must be a member of this group (not a deleted user)."
    if fields:
        raise invalid(fields)
    return shares


def write(session: Session, expense: Expense, body: ExpenseIn, shares: dict[uuid.UUID, int]):
    expense.title = body.title
    expense.amount_cents = body.amount_cents
    expense.date = body.date
    expense.paid_by_id = body.paid_by_id
    expense.split_type = body.split.type
    # Weights only for a split by shares; equal and exact splits store none.
    weights = (
        {s.user_id: s.weight for s in body.split.shares}
        if isinstance(body.split, SharesSplit)
        else {}
    )
    session.flush()
    session.add_all(
        ExpenseShare(
            expense_id=expense.id,
            user_id=u,
            group_id=expense.group_id,
            amount_cents=c,
            weight=weights.get(u),
        )
        for u, c in shares.items()
    )


def locked_expense(session: Session, group: Group, expense_id: str) -> Expense:
    """The expense, locked until commit. Not in this group or unknown: the same 404."""
    try:
        eid = uuid.UUID(expense_id)
    except ValueError:
        raise not_found() from None
    expense = session.scalar(
        select(Expense).where(Expense.id == eid, Expense.group_id == group.id).with_for_update()
    )
    if expense is None:
        raise not_found()
    return expense


# --- reading --------------------------------------------------------------------------

NEWEST_FIRST = (Expense.date.desc(), Expense.created_at.desc(), Expense.id.desc())


def expense_cursor(expense: Expense) -> str:
    return encode_cursor(expense.date.isoformat(), expense.created_at.isoformat(), str(expense.id))


def views(session: Session, user: User, rows: Iterable[tuple[Expense, str]]) -> list[ExpenseOut]:
    """Expenses as in the API, in the order given: two queries for any number.

    Each expense is read again together with its shares in one statement, so an edit
    committed meanwhile shows whole (old or new), never the amount of one version with
    the shares of the other. One deleted meanwhile is left out.
    """
    rows = list(rows)
    if not rows:
        return []
    group_names = {e.id: name for e, name in rows}
    current: dict[uuid.UUID, Expense] = {}
    shares: dict[uuid.UUID, dict[uuid.UUID, tuple[int, int | None]]] = defaultdict(dict)
    for expense, user_id, cents, weight in session.execute(
        select(Expense, ExpenseShare.user_id, ExpenseShare.amount_cents, ExpenseShare.weight)
        .join(ExpenseShare, ExpenseShare.expense_id == Expense.id)
        .where(Expense.id.in_(group_names))
        .execution_options(populate_existing=True)  # this statement's values, not cached ones
    ):
        current[expense.id] = expense
        shares[expense.id][user_id] = (cents, weight)
    people_ids = {e.paid_by_id for e in current.values()} | {
        e.created_by_id for e in current.values()
    }
    people_ids |= {u for s in shares.values() for u in s}
    people = {
        uid: Person(id=uid, name=name, deleted=gone)
        for uid, name, gone in session.execute(
            select(User.id, User.name, User.deleted_at.is_not(None)).where(User.id.in_(people_ids))
        )
    }
    result = []
    for eid in group_names:
        if (expense := current.get(eid)) is None:
            continue
        mine = shares[eid]
        paid = expense.amount_cents if expense.paid_by_id == user.id else 0
        result.append(
            ExpenseOut(
                id=expense.id,
                group=GroupRef(id=expense.group_id, name=group_names[eid]),
                title=expense.title,
                amount_cents=expense.amount_cents,
                date=expense.date,
                paid_by=people[expense.paid_by_id],
                split_type=expense.split_type,
                shares=[
                    ShareOut(user=people[u], amount_cents=c, weight=w)
                    for u, (c, w) in sorted(mine.items())
                ],
                your_net_cents=paid - mine.get(user.id, (0, None))[0],
                created_by=people[expense.created_by_id],
                created_at=expense.created_at,
            )
        )
    return result


def expense_page(
    session: Session, user: User, which: ColumnElement[bool], limit: int, cursor: str | None
) -> ExpensePage:
    query = (
        select(Expense, Group.name)
        .join(Group, Group.id == Expense.group_id)
        .where(which)
        .order_by(*NEWEST_FIRST)
        .limit(limit + 1)
    )
    if cursor is not None:
        query = query.where(
            tuple_(Expense.date, Expense.created_at, Expense.id)
            < tuple_(*parse(cursor, date.fromisoformat, timestamp, uuid.UUID))
        )
    rows = session.execute(query).all()
    more = len(rows) > limit
    rows = rows[:limit]
    return ExpensePage(
        items=views(session, user, rows),
        next_cursor=expense_cursor(rows[-1][0]) if more else None,
    )


def in_your_groups(user: User) -> ColumnElement[bool]:
    mine = select(GroupMember.group_id).where(GroupMember.user_id == user.id)
    return Expense.group_id.in_(mine)


# --- endpoints ------------------------------------------------------------------------


@router.post("/groups/{group_id}/expenses", status_code=status.HTTP_201_CREATED)
def create_expense(
    group_id: str,
    body: ExpenseIn,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> ExpenseOut:
    group = member_group(session, group_id, user)
    shares = checked_shares(session, group, body, already_on=set())
    expense = Expense(id=uuid.uuid4(), group_id=group.id, created_by_id=user.id)
    session.add(expense)
    write(session, expense, body, shares)
    session.commit()  # the expense and its shares together, or neither
    return views(session, user, [(expense, group.name)])[0]


@router.get("/groups/{group_id}/expenses")
def list_group_expenses(
    group_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    limit: Limit = 20,
    cursor: str | None = None,
) -> ExpensePage:
    group = member_group(session, group_id, user)
    return expense_page(session, user, Expense.group_id == group.id, limit, cursor)


@router.get("/expenses")
def list_your_expenses(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    limit: Limit = 20,
    cursor: str | None = None,
) -> ExpensePage:
    return expense_page(session, user, in_your_groups(user), limit, cursor)


@router.put("/groups/{group_id}/expenses/{expense_id}")
def replace_expense(
    group_id: str,
    expense_id: str,
    body: ExpenseIn,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> ExpenseOut:
    group = member_group(session, group_id, user)
    expense = locked_expense(session, group, expense_id)
    old = set(
        session.scalars(
            select(ExpenseShare.user_id).where(ExpenseShare.expense_id == expense.id)
        ).all()
    )
    shares = checked_shares(session, group, body, already_on=old | {expense.paid_by_id})
    session.execute(delete(ExpenseShare).where(ExpenseShare.expense_id == expense.id))
    write(session, expense, body, shares)
    session.commit()
    return views(session, user, [(expense, group.name)])[0]


@router.delete("/groups/{group_id}/expenses/{expense_id}", status_code=204)
def delete_expense(
    group_id: str,
    expense_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Response:
    group = member_group(session, group_id, user)
    expense = locked_expense(session, group, expense_id)
    session.delete(expense)  # its shares go with it (ON DELETE CASCADE)
    session.commit()
    return Response(status_code=204)
