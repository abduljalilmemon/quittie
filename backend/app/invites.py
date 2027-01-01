"""Invite links (docs/api.md, "Invites").

A link is {WEB_APP_URL}/join/{token}. The token is random (256 bits) and only its
SHA-256 is stored. It works for 7 days, as often as needed. Tokens never reach a log:
app/logs.py hides them in request paths.
"""

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import ApiError
from app.groups import member_group
from app.models import Group, GroupMember, Invite, User
from app.rate_limit import EVERYONE, INVITE_PREVIEW, INVITES, check, limited_by
from app.schemas import UtcDatetime
from app.settings import settings

router = APIRouter()

VALID_FOR = timedelta(days=7)
TOKEN_BYTES = 32  # 256 bits; the contract asks for at least 128
MAX_TOKEN_LENGTH = 100  # token_urlsafe(32) is 43 characters; longer ones are never ours


class NewInvite(BaseModel):
    token: str
    url: str
    expires_at: UtcDatetime


class InviteGroup(BaseModel):
    name: str
    emoji: str
    member_count: int


class InvitePreview(BaseModel):
    group: InviteGroup
    expires_at: UtcDatetime


class Accepted(BaseModel):
    group_id: uuid.UUID


def token_hash(token: str) -> bytes:
    return hashlib.sha256(token.encode("utf-8", "replace")).digest()


def find_invite(session: Session, token: str) -> Invite:
    """The invite for this token: 404 if there is none, 410 if it has expired."""
    invite = None
    if len(token) <= MAX_TOKEN_LENGTH:
        invite = session.scalar(select(Invite).where(Invite.token_hash == token_hash(token)))
    if invite is None:
        raise ApiError(404, "invite_not_found", "This invite link doesn't exist.")
    if invite.expires_at <= datetime.now(UTC):
        raise ApiError(410, "invite_expired", "This invite link has expired.")
    return invite


@router.post("/groups/{group_id}/invites", status_code=status.HTTP_201_CREATED)
def create_invite(
    group_id: str,
    user: Annotated[User, Depends(limited_by(INVITES))],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
) -> NewInvite:
    group = member_group(session, group_id, user)
    token = secrets.token_urlsafe(TOKEN_BYTES)
    expires_at = (datetime.now(UTC) + VALID_FOR).replace(microsecond=0)
    session.add(
        Invite(
            group_id=group.id,
            token_hash=token_hash(token),
            created_by_id=user.id,
            expires_at=expires_at,
        )
    )
    session.commit()
    response.headers["Cache-Control"] = "no-store"  # the token lets anyone join
    url = f"{settings.web_app_url.rstrip('/')}/join/{token}"
    return NewInvite(token=token, url=url, expires_at=expires_at)


@router.get("/invites/{token}")
def preview_invite(
    token: str, session: Annotated[Session, Depends(get_session)], response: Response
) -> InvitePreview:
    """No login needed: the join page shows the group before the user logs in."""
    check(INVITE_PREVIEW, EVERYONE)  # one limit for all: see app/rate_limit.py
    response.headers["Cache-Control"] = "no-store"  # the URL holds the token
    invite = find_invite(session, token)
    group = session.get_one(Group, invite.group_id)
    count = session.scalar(
        select(func.count()).select_from(GroupMember).where(GroupMember.group_id == group.id)
    )
    return InvitePreview(
        group=InviteGroup(name=group.name, emoji=group.emoji, member_count=count),
        expires_at=invite.expires_at,
    )


@router.post("/invites/{token}/accept")
def accept_invite(
    token: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
) -> Accepted:
    response.headers["Cache-Control"] = "no-store"  # the URL holds the token
    invite = find_invite(session, token)
    # Lock the group row until commit: joins to one group take turns, so two people
    # can't both take the last place.
    session.execute(select(Group.id).where(Group.id == invite.group_id).with_for_update())
    already = session.scalar(
        select(GroupMember.user_id).where(
            GroupMember.group_id == invite.group_id, GroupMember.user_id == user.id
        )
    )
    if already is None:
        count = session.scalar(select(func.count()).where(GroupMember.group_id == invite.group_id))
        if count >= settings.max_group_members:
            raise ApiError(
                409,
                "group_full",
                "This group is full: a group can have at most "
                f"{settings.max_group_members} members.",
            )
        # ON CONFLICT DO NOTHING: two accepts by the same user end up as one row.
        session.execute(
            insert(GroupMember)
            .values(group_id=invite.group_id, user_id=user.id)
            .on_conflict_do_nothing(index_elements=["group_id", "user_id"])
        )
    session.commit()
    return Accepted(group_id=invite.group_id)
