"""GET /groups/{group_id}/payment-details (docs/api.md, "Settle-up"; docs/girocode.md).

Only for someone the caller owes right now: there must be a suggested transfer from the
caller to them, so details don't show up without a reason. Not a protection: any member
can create such a debt, so saved details count as visible to all members of your groups.
This is the only way to see another person's IBAN or PayPal.me name, so the response is
never cached. The GiroCode and PayPal.me link come from app/payments/.
"""

import base64
import logging
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.debts import simplify_debts
from app.errors import forbidden, invalid, not_found
from app.groups import group_money, member_group
from app.models import BankAccount, User
from app.money import MAX_AMOUNT_CENTS
from app.payments.girocode import (
    GiroCodeError,
    build_epc_payload,
    girocode_reference,
    payload_reference,
    paypal_me_link,
)
from app.payments.girocode_qr import epc_qr_svg
from app.schemas import Person

logger = logging.getLogger(__name__)

router = APIRouter()


class BankTransfer(BaseModel):
    account_holder: str
    iban: str
    bic: str | None
    girocode_payload: str
    girocode_svg: str  # a data URL for <img src>


class PaymentDetails(BaseModel):
    to_user: Person
    amount_cents: int
    reference: str
    bank_transfer: BankTransfer | None
    paypal_me_url: str | None


def owed_to(balances: dict[uuid.UUID, int], payer: uuid.UUID, payee: uuid.UUID) -> int:
    """What the suggested transfers say payer pays payee now; 0 if nothing."""
    return sum(
        t.amount_cents for t in simplify_debts(balances) if (t.from_id, t.to_id) == (payer, payee)
    )


def bank_transfer(account: BankAccount, amount_cents: int, reference: str) -> BankTransfer:
    payload = build_epc_payload(
        account.account_holder, account.iban, amount_cents, reference, bic=account.bic
    )
    svg = base64.b64encode(epc_qr_svg(payload).encode()).decode()
    return BankTransfer(
        account_holder=account.account_holder,
        iban=account.iban,
        bic=account.bic,
        girocode_payload=payload,
        girocode_svg=f"data:image/svg+xml;base64,{svg}",
    )


def usable_bank_transfer(
    account: BankAccount, amount_cents: int, reference: str
) -> BankTransfer | None:
    """None for an account saved before today's rules (e.g. a non-SEPA IBAN): no 500."""
    try:
        return bank_transfer(account, amount_cents, reference)
    except GiroCodeError as error:  # fixed texts, never the IBAN or the name
        logger.warning("saved bank account can't make a GiroCode: %s", error)
        return None


@router.get("/groups/{group_id}/payment-details")
def payment_details(
    group_id: str,
    to_user_id: uuid.UUID,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    response: Response,
    amount_cents: Annotated[int | None, Query(ge=1, le=MAX_AMOUNT_CENTS)] = None,
) -> PaymentDetails:
    group = member_group(session, group_id, user)
    money = group_money(session, [group.id])[group.id]
    people = money.people()
    if to_user_id not in people:
        raise not_found()
    owed = owed_to(money.balances, user.id, to_user_id)
    if owed == 0:
        raise forbidden("You don't owe this person anything right now.", code="not_owed")
    amount = owed if amount_cents is None else amount_cents
    if amount > owed:
        raise invalid({"amount_cents": "That's more than you owe this person."})

    response.headers["Cache-Control"] = "no-store"  # holds someone's IBAN
    payee = people[to_user_id]
    reference = girocode_reference(group.name)
    account = None if payee.deleted else session.get(BankAccount, to_user_id)
    paypal = None if payee.deleted else session.get_one(User, to_user_id).paypal_me
    transfer = usable_bank_transfer(account, amount, reference) if account else None
    return PaymentDetails(
        to_user=payee,
        amount_cents=amount,
        # Exactly the text in the GiroCode, which may have had to shorten it.
        reference=payload_reference(transfer.girocode_payload) if transfer else reference,
        bank_transfer=transfer,
        paypal_me_url=paypal_me_link(paypal, amount) if paypal else None,
    )
