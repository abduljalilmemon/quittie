"""PUT/DELETE /me/bank-account (docs/api.md, "Profile"; docs/girocode.md, section 3).

Only the user sets their own account. The IBAN is stored without spaces, uppercase,
with its checksum checked. Personal data: never logged, never in an error message
(the messages below are fixed texts).
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator
from pydantic_core import PydanticCustomError
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import current_user, lock_live_user
from app.db import get_session
from app.models import BankAccount, User
from app.payments.girocode import GiroCodeError, has_latin_letters, normalize_bic, normalize_iban
from app.rate_limit import BANK_ACCOUNT, check

router = APIRouter()

AccountHolder = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=70, pattern=r"^[^\x00-\x1f\x7f]*$"
    ),
]


class BankAccountOut(BaseModel):
    account_holder: str
    iban: str
    bic: str | None


class BankAccountIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    account_holder: AccountHolder  # the name on the account; banks check it (issue #40)
    iban: str
    bic: str | None = None

    @field_validator("account_holder")
    @classmethod
    def usable_in_a_girocode(cls, value: str) -> str:
        # Saved as typed; the GiroCode gets the bank-safe form (é -> e, emoji removed).
        # If that leaves no letter, no bank could take the name.
        if not has_latin_letters(value):
            raise PydanticCustomError(
                "latin_letters", "Please type your name in Latin letters, as on your bank card."
            )
        return value

    @field_validator("iban", mode="before")
    @classmethod
    def valid_iban(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Enter the IBAN as text.")
        try:
            return normalize_iban(value)
        except GiroCodeError as error:  # fixed texts: never the IBAN itself
            if "checksum" in str(error):
                raise ValueError("IBAN checksum is wrong.") from None
            if "SEPA" in str(error):
                raise ValueError(
                    "This IBAN is from a country outside SEPA, so it can't be paid by GiroCode."
                ) from None
            if "length" in str(error):
                raise ValueError("This IBAN has the wrong length for its country.") from None
            raise ValueError("This isn't a valid IBAN.") from None

    @field_validator("bic", mode="before")
    @classmethod
    def valid_bic(cls, value: object) -> object:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if not isinstance(value, str):
            raise ValueError("Enter the BIC as text.")
        try:
            return normalize_bic(value)
        except GiroCodeError:
            raise ValueError("A BIC has 8 or 11 letters and digits.") from None


def bank_account_of(session: Session, user_id: uuid.UUID) -> BankAccountOut | None:
    account = session.get(BankAccount, user_id)
    if account is None:
        return None
    return BankAccountOut(account_holder=account.account_holder, iban=account.iban, bic=account.bic)


def save_bank_account(session: Session, user: User, body: BankAccountIn) -> None:
    values = {"account_holder": body.account_holder, "iban": body.iban, "bic": body.bic}
    session.execute(
        insert(BankAccount)
        .values(user_id=user.id, **values)
        .on_conflict_do_update(index_elements=["user_id"], set_=values)
    )


@router.put("/me/bank-account")
def put_bank_account(
    body: BankAccountIn,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
) -> BankAccountOut:
    # Counted only once the body is valid: a mistyped IBAN doesn't use up the saves.
    check(BANK_ACCOUNT, str(user.id))
    lock_live_user(session, user)
    save_bank_account(session, user, body)
    session.commit()
    response.headers["Cache-Control"] = "no-store"
    return BankAccountOut(account_holder=body.account_holder, iban=body.iban, bic=body.bic)


@router.delete("/me/bank-account", status_code=204)
def delete_bank_account(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
) -> Response:
    session.execute(delete(BankAccount).where(BankAccount.user_id == user.id))
    session.commit()
    return Response(status_code=204)
