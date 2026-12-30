"""Database tables (docs/api.md). Money is BIGINT cents, never floats (docs/money-rules.md).

Members never leave a group in the beta, so foreign keys to group_members let the
database itself check that payers and participants are members.
A deleted user keeps their row (and memberships) without personal data; their bank
account row is deleted.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.money import MAX_AMOUNT_CENTS, MAX_WEIGHT

AMOUNT_IN_RANGE = f"amount_cents BETWEEN 1 AND {MAX_AMOUNT_CENTS}"


def created_at() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


def member_fk(column: str) -> ForeignKeyConstraint:
    return ForeignKeyConstraint(
        ["group_id", column], ["group_members.group_id", "group_members.user_id"]
    )


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "deleted_at IS NULL OR (email IS NULL AND paypal_me IS NULL AND name = 'Deleted user')",
            name="deleted_user_has_no_personal_data",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)  # Supabase user id ("sub")
    email: Mapped[str | None] = mapped_column(String(320))
    # iat of the token the email came from: only a newer token may change it.
    email_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    name: Mapped[str] = mapped_column(String(50))
    paypal_me: Mapped[str | None] = mapped_column(String(64))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_at()


class Group(Base):
    __tablename__ = "groups"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(50))
    emoji: Mapped[str] = mapped_column(String(16), default="👥")
    created_at: Mapped[datetime] = created_at()


class GroupMember(Base):
    __tablename__ = "group_members"

    group_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("groups.id"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True, index=True)
    joined_at: Mapped[datetime] = created_at()


class Invite(Base):
    __tablename__ = "invites"
    __table_args__ = (member_fk("created_by_id"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    group_id: Mapped[uuid.UUID] = mapped_column(index=True)
    token_hash: Mapped[bytes] = mapped_column(LargeBinary(32), unique=True)  # SHA-256
    created_by_id: Mapped[uuid.UUID]
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_at()


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint(AMOUNT_IN_RANGE, name="amount_in_range"),
        CheckConstraint("split_type IN ('equal', 'exact', 'shares')", name="known_split_type"),
        UniqueConstraint("id", "group_id"),  # target of expense_shares' foreign key
        member_fk("paid_by_id"),
        member_fk("created_by_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    group_id: Mapped[uuid.UUID] = mapped_column(index=True)
    title: Mapped[str] = mapped_column(String(100))
    amount_cents: Mapped[int] = mapped_column(BigInteger)
    date: Mapped[date]
    paid_by_id: Mapped[uuid.UUID]
    split_type: Mapped[str] = mapped_column(String(10))
    created_by_id: Mapped[uuid.UUID]
    created_at: Mapped[datetime] = created_at()
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ExpenseShare(Base):
    """One participant's share. The shares of an expense add up to its amount (checked in code).

    weight is set only for split_type "shares" (the ratio, kept so an edit shows it again);
    it is NULL for equal and exact splits (checked in code: the rule spans two tables).
    """

    __tablename__ = "expense_shares"
    __table_args__ = (
        CheckConstraint("amount_cents >= 0", name="amount_not_negative"),
        CheckConstraint(f"weight BETWEEN 1 AND {MAX_WEIGHT}", name="weight_in_range"),
        ForeignKeyConstraint(
            ["expense_id", "group_id"], ["expenses.id", "expenses.group_id"], ondelete="CASCADE"
        ),
        member_fk("user_id"),
    )

    expense_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    group_id: Mapped[uuid.UUID]
    amount_cents: Mapped[int] = mapped_column(BigInteger)
    weight: Mapped[int | None] = mapped_column(Integer)


class BankAccount(Base):
    """The user's own account, visible to members of their groups (docs/girocode.md, section 3).

    Personal data: never logged. The hosting's database disks are encrypted.
    """

    __tablename__ = "bank_accounts"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    account_holder: Mapped[str] = mapped_column(String(70))
    iban: Mapped[str] = mapped_column(String(34))  # no spaces, uppercase, checksum checked
    bic: Mapped[str | None] = mapped_column(String(11))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Settlement(Base):
    """A payment from_user made to to_user outside Quittie (docs/money-rules.md, section 5)."""

    __tablename__ = "settlements"
    __table_args__ = (
        CheckConstraint(AMOUNT_IN_RANGE, name="amount_in_range"),
        CheckConstraint("from_user_id <> to_user_id", name="two_different_users"),
        CheckConstraint("method IN ('girocode', 'paypal', 'cash', 'other')", name="known_method"),
        member_fk("from_user_id"),
        member_fk("to_user_id"),
        member_fk("created_by_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    group_id: Mapped[uuid.UUID] = mapped_column(index=True)
    from_user_id: Mapped[uuid.UUID]
    to_user_id: Mapped[uuid.UUID]
    amount_cents: Mapped[int] = mapped_column(BigInteger)
    method: Mapped[str] = mapped_column(String(10))
    created_by_id: Mapped[uuid.UUID]
    created_at: Mapped[datetime] = created_at()


class ReceiptScansPerUser(Base):
    """How many receipt scans a user started on a Berlin day (app/receipts.py).

    Only counts, no photo and no receipt text. Deleted with the account.
    """

    __tablename__ = "receipt_scans_per_user"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    day: Mapped[date] = mapped_column(primary_key=True)
    count: Mapped[int]


class ReceiptScansPerDay(Base):
    """Receipt scans of all users together on a Berlin day: caps the AI cost.

    Not linked to users, so deleting an account doesn't lower it.
    """

    __tablename__ = "receipt_scans_per_day"

    day: Mapped[date] = mapped_column(primary_key=True)
    count: Mapped[int]
