"""scripts/weekly_metrics.py: right counts, read-only, no personal data in the output."""

import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.exc import DBAPIError

import app.db
from app.models import Expense, Group, GroupMember, Settlement, User
from scripts import weekly_metrics
from scripts.weekly_metrics import format_report, read_only, weekly_report

EMAIL = "zelda.metrics.person@example.org"
NAME = "Zelda Metricsperson"


def add_activity(db) -> date:
    """Two users (one deleted), a group, an expense and a settlement. Returns today (Berlin)."""
    zelda = User(id=uuid.uuid4(), email=EMAIL, name=NAME)
    gone = User(
        id=uuid.uuid4(),
        email=None,
        name="Deleted user",
        deleted_at=datetime.now(UTC),
    )
    group = Group(name="Metrics WG")
    db.add_all([zelda, gone, group])
    db.flush()
    db.add_all([GroupMember(group_id=group.id, user_id=u.id) for u in (zelda, gone)])
    db.flush()
    db.add(
        Expense(
            group_id=group.id,
            title="Pizza",
            amount_cents=4790,
            date=date.today(),
            paid_by_id=zelda.id,
            split_type="equal",
            created_by_id=zelda.id,
        )
    )
    db.add(
        Settlement(
            group_id=group.id,
            from_user_id=gone.id,
            to_user_id=zelda.id,
            amount_cents=1000,
            method="cash",
            created_by_id=zelda.id,
        )
    )
    db.flush()
    return db.scalar(select(func.date(func.timezone("Europe/Berlin", func.now()))))


def test_counts_new_rows_per_week_and_all_time(db):
    today = db.scalar(select(func.date(func.timezone("Europe/Berlin", func.now()))))
    before = weekly_report(db.connection(), 3, today)

    add_activity(db)
    after = weekly_report(db.connection(), 3, today)

    this_week = after.weeks[-1]
    assert this_week == today - timedelta(days=today.weekday())  # a Monday
    assert after.weeks == [this_week - timedelta(weeks=n) for n in (2, 1, 0)]
    added = {"Users": 2, "Groups": 1, "Expenses": 1, "Settle-ups": 1}
    for name, count in added.items():
        assert after.new[name][this_week] - before.new[name][this_week] == count
    # The deleted user signed up this week but is not an account any more.
    assert after.totals["Users"] - before.totals["Users"] == 1
    for name in ("Groups", "Expenses", "Settle-ups"):
        assert after.totals[name] - before.totals[name] == 1


def test_output_has_counts_only(db):
    today = add_activity(db)
    text_out = format_report(weekly_report(db.connection(), 2, today))

    assert "Users" in text_out and "Settle-ups" in text_out and "All time" in text_out
    for secret in (EMAIL, NAME, "Zelda", "Metrics WG", "Pizza", "4790", "1000"):
        assert secret not in text_out


def test_connection_is_read_only(migrated):
    with read_only(app.db.engine) as connection:
        with pytest.raises(DBAPIError) as error:
            connection.execute(
                text("INSERT INTO groups (id, name, emoji) VALUES (gen_random_uuid(), 'x', 'x')")
            )
    assert error.value.orig.sqlstate == "25006"  # read_only_sql_transaction


def test_main_prints_the_table(migrated, capsys):
    assert weekly_metrics.main(["--weeks", "2"]) == 0
    out = capsys.readouterr().out
    assert out.splitlines()[0].startswith("Week from")
    assert len(out.splitlines()) == 2 + 2 + 3  # header, line, 2 weeks, line, totals, note


def test_main_never_prints_the_database_url(monkeypatch, capsys):
    unreachable = create_engine(
        "postgresql+psycopg://metricsuser:metricspassword@127.0.0.1:1/metricsdb",
        connect_args={"connect_timeout": 2},
    )
    monkeypatch.setattr(app.db, "engine", unreachable)

    assert weekly_metrics.main([]) == 1

    captured = capsys.readouterr()
    printed = captured.out + captured.err
    assert "Could not read the database (OperationalError)." in printed
    for part in ("metricsuser", "metricspassword", "127.0.0.1", "metricsdb"):
        assert part not in printed
