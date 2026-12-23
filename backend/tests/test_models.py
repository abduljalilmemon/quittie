"""Database tables and their constraints (docs/api.md, docs/money-rules.md). Needs Postgres."""

import uuid
from datetime import UTC, date, datetime

import pytest
from alembic import command
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError

from app.db import engine
from app.models import Expense, ExpenseShare, Group, GroupMember, User
from tests.conftest import alembic_config, is_local_database

MAX_CENTS = 99_999_999_999


def make_user(db, name="Sara") -> User:
    user = User(id=uuid.uuid4(), name=name)
    db.add(user)
    db.flush()
    return user


def make_group(db, *members: User) -> Group:
    group = Group(name="Flat 4B")
    db.add(group)
    db.flush()
    db.add_all(GroupMember(group_id=group.id, user_id=m.id) for m in members)
    db.flush()
    return group


def make_expense(
    db, group, payer, amount_cents=1000, split_type="equal", created_by=None
) -> Expense:
    expense = Expense(
        group_id=group.id,
        title="Groceries",
        amount_cents=amount_cents,
        date=date(2026, 12, 20),
        paid_by_id=payer.id,
        split_type=split_type,
        created_by_id=(created_by or payer).id,
    )
    db.add(expense)
    db.flush()
    return expense


def test_migrations_match_the_models(migrated):
    command.check(alembic_config())  # raises if a model change has no migration


@pytest.mark.skipif(not is_local_database(), reason="drops all tables: local databases only")
def test_migration_downgrades_and_upgrades_again(migrated):
    command.downgrade(alembic_config(), "base")
    assert "expenses" not in inspect(engine).get_table_names()
    command.upgrade(alembic_config(), "head")
    tables = set(inspect(engine).get_table_names())
    assert {"users", "groups", "group_members", "invites", "expenses"} <= tables
    assert "expense_shares" in tables


def test_amount_up_to_the_girocode_maximum_is_stored_exactly(db):
    sara = make_user(db)
    expense = make_expense(db, make_group(db, sara), sara, amount_cents=MAX_CENTS)
    db.expire_all()
    stored = db.get(Expense, expense.id).amount_cents
    assert stored == MAX_CENTS
    assert type(stored) is int


@pytest.mark.parametrize("amount_cents", [0, -1, MAX_CENTS + 1])
def test_expense_amount_out_of_range_is_rejected(db, amount_cents):
    sara = make_user(db)
    group = make_group(db, sara)
    with pytest.raises(IntegrityError, match="ck_expenses_amount_in_range"):
        make_expense(db, group, sara, amount_cents=amount_cents)


def test_expense_split_type_must_be_equal_or_exact(db):
    sara = make_user(db)
    group = make_group(db, sara)
    with pytest.raises(IntegrityError, match="ck_expenses_known_split_type"):
        make_expense(db, group, sara, split_type="percent")


def test_payer_must_be_a_member_of_the_group(db):
    sara, stranger = make_user(db), make_user(db, "Max")
    group = make_group(db, sara)
    with pytest.raises(IntegrityError, match="fk_expenses_group_id_paid_by_id_group_members"):
        make_expense(db, group, stranger, created_by=sara)


def share(expense, user, amount_cents) -> ExpenseShare:
    return ExpenseShare(
        expense_id=expense.id, group_id=expense.group_id, user_id=user.id, amount_cents=amount_cents
    )


def test_share_can_be_zero_but_not_negative(db):
    sara, jonas, mia = make_user(db), make_user(db, "Jonas"), make_user(db, "Mia")
    group = make_group(db, sara, jonas, mia)
    expense = make_expense(db, group, sara, amount_cents=1)
    db.add_all([share(expense, sara, 1), share(expense, jonas, 0)])
    db.flush()
    with pytest.raises(IntegrityError, match="ck_expense_shares_amount_not_negative"):
        db.add(share(expense, mia, -1))
        db.flush()


def test_share_user_must_be_a_member_of_the_group(db):
    sara, stranger = make_user(db), make_user(db, "Max")
    expense = make_expense(db, make_group(db, sara), sara)
    with pytest.raises(IntegrityError, match="fk_expense_shares_group_id_user_id_group_members"):
        db.add(share(expense, stranger, 1000))
        db.flush()


def test_share_group_must_match_the_expense_group(db):
    sara = make_user(db)
    expense = make_expense(db, make_group(db, sara), sara)
    other_group = make_group(db, sara)
    with pytest.raises(IntegrityError, match="fk_expense_shares_expense_id_group_id_expenses"):
        db.add(
            ExpenseShare(
                expense_id=expense.id, group_id=other_group.id, user_id=sara.id, amount_cents=1000
            )
        )
        db.flush()


def test_deleted_user_keeps_no_name(db):
    gone = User(id=uuid.uuid4(), name="Sara Müller", deleted_at=datetime.now(UTC))
    with pytest.raises(IntegrityError, match="ck_users_deleted_user_has_no_personal_data"):
        db.add(gone)
        db.flush()


def test_deleted_user_is_stored_as_deleted_user(db):
    db.add(User(id=uuid.uuid4(), name="Deleted user", deleted_at=datetime.now(UTC)))
    db.flush()
