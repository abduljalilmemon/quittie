"""Database tables and their constraints (docs/api.md, docs/money-rules.md). Needs Postgres."""

import uuid
from datetime import UTC, date, datetime

import pytest
from alembic import command
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.db import engine
from app.models import Expense, ExpenseShare, Group, GroupMember, User
from tests.conftest import alembic_config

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


def test_migration_downgrades_and_upgrades_again(migrated):
    command.downgrade(alembic_config(), "base")
    assert "expenses" not in inspect(engine).get_table_names()
    command.upgrade(alembic_config(), "head")
    tables = set(inspect(engine).get_table_names())
    assert {"users", "groups", "group_members", "invites", "expenses"} <= tables
    assert "expense_shares" in tables


BEFORE_SHARES = "17b4188e4f21"  # the migration before the shares split


def stored_expenses(ids) -> dict:
    """{expense id: (split_type, {user id: (amount_cents, weight or "no column")})}."""
    has_weight = "weight" in {c["name"] for c in inspect(engine).get_columns("expense_shares")}
    weight = "weight" if has_weight else "NULL"
    with engine.connect() as c:
        types = dict(
            c.execute(
                text("SELECT id, split_type FROM expenses WHERE id = ANY(:ids)"), {"ids": ids}
            ).all()
        )
        result = {eid: (t, {}) for eid, t in types.items()}
        for eid, uid, cents, w in c.execute(
            text(
                f"SELECT expense_id, user_id, amount_cents, {weight} FROM expense_shares"
                " WHERE expense_id = ANY(:ids)"
            ),
            {"ids": ids},
        ):
            result[eid][1][uid] = (cents, w if has_weight else "no column")
    return result


def test_shares_migration_keeps_every_cent(migrated):
    config = alembic_config()
    sara, jonas, gid = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    equal_id, exact_id, shares_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()

    def add_expense(c, eid, split_type, shares):
        c.execute(
            text(
                "INSERT INTO expenses (id, group_id, title, amount_cents, date, paid_by_id,"
                " split_type, created_by_id) VALUES (:id, :g, 'Trip', :amount, '2026-12-20',"
                " :sara, :type, :sara)"
            ),
            {
                "id": eid,
                "g": gid,
                "amount": sum(s[1] for s in shares),
                "sara": sara,
                "type": split_type,
            },
        )
        for uid, cents, *weight in shares:
            c.execute(
                text(
                    "INSERT INTO expense_shares (expense_id, user_id, group_id, amount_cents"
                    + (", weight" if weight else "")
                    + ") VALUES (:e, :u, :g, :cents"
                    + (", :w" if weight else "")
                    + ")"
                ),
                {"e": eid, "u": uid, "g": gid, "cents": cents, "w": weight[0] if weight else None},
            )

    command.downgrade(config, BEFORE_SHARES)
    try:
        with engine.begin() as c:
            for uid, name in ((sara, "Sara"), (jonas, "Jonas")):
                c.execute(
                    text("INSERT INTO users (id, name) VALUES (:id, :n)"), {"id": uid, "n": name}
                )
            c.execute(
                text("INSERT INTO groups (id, name, emoji) VALUES (:g, 'Trip', '🏖')"), {"g": gid}
            )
            for uid in (sara, jonas):
                c.execute(
                    text("INSERT INTO group_members (group_id, user_id) VALUES (:g, :u)"),
                    {"g": gid, "u": uid},
                )
            add_expense(c, equal_id, "equal", [(sara, 334), (jonas, 333)])
            add_expense(c, exact_id, "exact", [(sara, 700), (jonas, 0)])
        before = stored_expenses([equal_id, exact_id])

        # Upgrade: existing expenses keep their type and cents, with no weights.
        command.upgrade(config, "head")
        after = stored_expenses([equal_id, exact_id])
        assert after == {
            eid: (t, {u: (cents, None) for u, (cents, _) in shares.items()})
            for eid, (t, shares) in before.items()
        }

        with engine.begin() as c:
            add_expense(c, shares_id, "shares", [(sara, 6667, 2), (jonas, 3333, 1)])

        # Downgrade: the shares expense becomes exact with the same cents.
        command.downgrade(config, BEFORE_SHARES)
        assert stored_expenses([shares_id]) == {
            shares_id: ("exact", {sara: (6667, "no column"), jonas: (3333, "no column")})
        }
        command.upgrade(config, "head")
        assert stored_expenses([shares_id, equal_id]) == {
            shares_id: ("exact", {sara: (6667, None), jonas: (3333, None)}),
            equal_id: after[equal_id],
        }
    finally:
        command.upgrade(config, "head")
        with engine.begin() as c:
            c.execute(text("DELETE FROM expenses WHERE group_id = :g"), {"g": gid})
            c.execute(text("DELETE FROM group_members WHERE group_id = :g"), {"g": gid})
            c.execute(text("DELETE FROM groups WHERE id = :g"), {"g": gid})
            c.execute(text("DELETE FROM users WHERE id IN (:a, :b)"), {"a": sara, "b": jonas})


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


def test_expense_split_type_must_be_equal_exact_or_shares(db):
    sara = make_user(db)
    group = make_group(db, sara)
    for split_type in ("equal", "exact", "shares"):
        make_expense(db, group, sara, split_type=split_type)
    with pytest.raises(IntegrityError, match="ck_expenses_known_split_type"):
        make_expense(db, group, sara, split_type="percent")


def test_payer_must_be_a_member_of_the_group(db):
    sara, stranger = make_user(db), make_user(db, "Max")
    group = make_group(db, sara)
    with pytest.raises(IntegrityError, match="fk_expenses_group_id_paid_by_id_group_members"):
        make_expense(db, group, stranger, created_by=sara)


def share(expense, user, amount_cents, weight=None) -> ExpenseShare:
    return ExpenseShare(
        expense_id=expense.id,
        group_id=expense.group_id,
        user_id=user.id,
        amount_cents=amount_cents,
        weight=weight,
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


def test_share_weight_is_empty_or_from_1_to_10000(db):
    sara, jonas, mia = make_user(db), make_user(db, "Jonas"), make_user(db, "Mia")
    expense = make_expense(db, make_group(db, sara, jonas, mia), sara, split_type="shares")
    db.add_all([share(expense, sara, 1000), share(expense, jonas, 0, weight=1)])
    db.add(share(expense, mia, 0, weight=10000))
    db.flush()
    db.expire_all()
    stored = db.get(ExpenseShare, (expense.id, mia.id)).weight
    assert (stored, type(stored)) == (10000, int)
    for weight in (0, -1, 10001):
        with (
            db.begin_nested(),
            pytest.raises(IntegrityError, match="ck_expense_shares_weight_in_range"),
        ):
            db.get(ExpenseShare, (expense.id, mia.id)).weight = weight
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
