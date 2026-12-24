"""Settlements (docs/api.md, "Settle-up"): a payment made outside Quittie, recorded here.

Either side may record one (e.g. cash) and either side may delete it; other members get
403. Any amount is allowed: paying more than you owe just turns the balance around.
A deleted user stays a member, so the other side can still record a payment with them.
Settlements never change, so a list page and its people can't get out of step.
"""

import uuid
from collections.abc import Iterable
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, tuple_
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import forbidden, invalid, not_found
from app.expenses import Cents, Limit
from app.groups import member_group
from app.models import GroupMember, Settlement, User
from app.paging import encode_cursor, parse, timestamp
from app.schemas import Person, UtcDatetime

router = APIRouter()

Method = Literal["girocode", "paypal", "cash", "other"]


class SettlementIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    from_user_id: uuid.UUID
    to_user_id: uuid.UUID
    amount_cents: Cents
    method: Method


class SettlementOut(BaseModel):
    id: uuid.UUID
    from_user: Person
    to_user: Person
    amount_cents: int
    method: Method
    created_by: Person
    created_at: UtcDatetime


class SettlementPage(BaseModel):
    items: list[SettlementOut]
    next_cursor: str | None


def views(session: Session, settlements: Iterable[Settlement]) -> list[SettlementOut]:
    settlements = list(settlements)
    ids = {s.from_user_id for s in settlements} | {s.to_user_id for s in settlements}
    ids |= {s.created_by_id for s in settlements}
    people = {
        uid: Person(id=uid, name=name, deleted=gone)
        for uid, name, gone in session.execute(
            select(User.id, User.name, User.deleted_at.is_not(None)).where(User.id.in_(ids))
        )
    }
    return [
        SettlementOut(
            id=s.id,
            from_user=people[s.from_user_id],
            to_user=people[s.to_user_id],
            amount_cents=s.amount_cents,
            method=s.method,
            created_by=people[s.created_by_id],
            created_at=s.created_at,
        )
        for s in settlements
    ]


@router.post("/groups/{group_id}/settlements", status_code=status.HTTP_201_CREATED)
def record_settlement(
    group_id: str,
    body: SettlementIn,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> SettlementOut:
    group = member_group(session, group_id, user)
    if body.from_user_id == body.to_user_id:
        raise invalid({"to_user_id": "Pick two different people."})
    members = set(
        session.scalars(select(GroupMember.user_id).where(GroupMember.group_id == group.id))
    )
    fields = {}
    if body.from_user_id not in members:
        fields["from_user_id"] = "Must be a member of this group."
    if body.to_user_id not in members:
        fields["to_user_id"] = "Must be a member of this group."
    if fields:
        raise invalid(fields)
    if user.id not in (body.from_user_id, body.to_user_id):
        raise forbidden("Only the payer or the person paid can record this.")
    settlement = Settlement(
        id=uuid.uuid4(),
        group_id=group.id,
        from_user_id=body.from_user_id,
        to_user_id=body.to_user_id,
        amount_cents=body.amount_cents,
        method=body.method,
        created_by_id=user.id,
    )
    session.add(settlement)
    session.commit()
    return views(session, [settlement])[0]


@router.get("/groups/{group_id}/settlements")
def list_settlements(
    group_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    limit: Limit = 20,
    cursor: str | None = None,
) -> SettlementPage:
    group = member_group(session, group_id, user)
    query = (
        select(Settlement)
        .where(Settlement.group_id == group.id)
        .order_by(Settlement.created_at.desc(), Settlement.id.desc())
        .limit(limit + 1)
    )
    if cursor is not None:
        query = query.where(
            tuple_(Settlement.created_at, Settlement.id)
            < tuple_(*parse(cursor, timestamp, uuid.UUID))
        )
    rows = session.scalars(query).all()
    more = len(rows) > limit
    rows = rows[:limit]
    last = rows[-1] if more else None
    return SettlementPage(
        items=views(session, rows),
        next_cursor=encode_cursor(last.created_at.isoformat(), str(last.id)) if last else None,
    )


@router.delete("/groups/{group_id}/settlements/{settlement_id}", status_code=204)
def delete_settlement(
    group_id: str,
    settlement_id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Response:
    group = member_group(session, group_id, user)
    try:
        sid = uuid.UUID(settlement_id)
    except ValueError:
        raise not_found() from None
    settlement = session.scalar(
        select(Settlement)
        .where(Settlement.id == sid, Settlement.group_id == group.id)
        .with_for_update()
    )
    if settlement is None:
        raise not_found()
    if user.id not in (settlement.from_user_id, settlement.to_user_id):
        raise forbidden("Only the payer or the person paid can delete this.")
    session.delete(settlement)
    session.commit()
    return Response(status_code=204)
