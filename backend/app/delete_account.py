"""DELETE /me (docs/api.md, "Profile"; issue #26).

Order: the Supabase login is deleted first, then our changes are committed.
- Supabase fails: nothing has changed here, 503, the user can try again.
- Our commit fails after Supabase deleted the login: the access token still works for
  up to an hour, and Supabase now answers "user_not_found", which counts as done, so
  a retry finishes the job.
Balances don't change: the user row stays (as "Deleted user") with every expense,
share and settlement. Only personal data goes: name, email, PayPal.me name, bank account,
and the user's receipt scan counts.
"""

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Response
from pydantic import BaseModel
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.auth import current_user
from app.db import get_session
from app.errors import invalid, service_unavailable
from app.models import BankAccount, ReceiptScansPerUser, User
from app.supabase_admin import SupabaseAdmin, SupabaseUnavailable, get_supabase_admin

router = APIRouter()

DELETED_NAME = "Deleted user"  # also required by a check constraint in app/models.py


class DeleteMe(BaseModel):
    confirm: str | None = None


@router.delete("/me", status_code=204)
def delete_me(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_session)],
    supabase: Annotated[SupabaseAdmin, Depends(get_supabase_admin)],
    body: Annotated[DeleteMe | None, Body()] = None,
) -> Response:
    if body is None or body.confirm != "DELETE":
        raise invalid({"confirm": 'Type "DELETE" to confirm.'})
    # Lock our row, so two deletes at once run one after the other.
    session.execute(select(User.id).where(User.id == user.id).with_for_update())
    try:
        supabase.delete_user(user.id)
    except SupabaseUnavailable:
        raise service_unavailable(
            "Your account can't be deleted right now. Try again soon."
        ) from None
    session.execute(delete(BankAccount).where(BankAccount.user_id == user.id))
    # Their scan counts go too; the all-users count (the cost cap) stays as it is.
    session.execute(delete(ReceiptScansPerUser).where(ReceiptScansPerUser.user_id == user.id))
    session.execute(
        update(User)
        .where(User.id == user.id)
        .values(
            name=DELETED_NAME,
            email=None,
            email_synced_at=None,
            paypal_me=None,
            deleted_at=func.now(),
        )
    )
    session.commit()
    return Response(status_code=204)
