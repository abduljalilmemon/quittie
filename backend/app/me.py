"""GET /me and PATCH /me (docs/api.md, "Profile"). The only place a user's own email and
bank account are returned."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator
from sqlalchemy.orm import Session

from app.auth import current_user, lock_live_user
from app.bank_account import BankAccountOut, bank_account_of
from app.db import get_session
from app.models import User

router = APIRouter()

Name = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=50, pattern=r"^[^\x00-\x1f\x7f]*$"
    ),
]
PaypalMe = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9]{1,64}$")]


class Me(BaseModel):
    id: uuid.UUID
    name: str
    email: str | None
    paypal_me: str | None
    bank_account: BankAccountOut | None


class MeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    paypal_me: PaypalMe | None = None  # null removes it

    @field_validator("name", mode="before")
    @classmethod
    def name_not_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("Name can't be empty.")
        return value


def me_response(session: Session, user: User, response: Response) -> Me:
    response.headers["Cache-Control"] = "no-store"  # holds the user's email and IBAN
    return Me(
        id=user.id,
        name=user.name,
        email=user.email,
        paypal_me=user.paypal_me,
        bank_account=bank_account_of(session, user.id),
    )


@router.get("/me")
def get_me(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
) -> Me:
    return me_response(session, user, response)


@router.patch("/me")
def patch_me(
    update: MeUpdate,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
) -> Me:
    lock_live_user(session, user)
    for field in update.model_fields_set:
        setattr(user, field, getattr(update, field))
    session.commit()
    return me_response(session, user, response)
