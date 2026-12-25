"""Weekly totals for the beta: new users, groups, expenses and settle-ups per week.

Run from backend/:  uv run python -m scripts.weekly_metrics [--weeks 4]

It reads the database in DATABASE_URL (the local one by default). Read-only: the
transaction is opened READ ONLY, so Postgres refuses any write. It prints counts
only: no names, emails, IBANs, group names or ids, and never the database URL.

Weeks start on Monday, Berlin time. "Users" in the all-time row are accounts that
are not deleted; a deleted account still counts as a sign-up in its week.
"""

import argparse
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import Connection, Engine, func, select, text
from sqlalchemy.exc import SQLAlchemyError

from app.models import Expense, Group, Settlement, User

TZ = "Europe/Berlin"
COLUMNS = {"Users": User, "Groups": Group, "Expenses": Expense, "Settle-ups": Settlement}


@dataclass
class Report:
    weeks: list[date]  # Mondays, oldest first
    new: dict[str, dict[date, int]]  # column -> week -> count
    totals: dict[str, int]


@contextmanager
def read_only(engine: Engine) -> Iterator[Connection]:
    """A connection whose transaction can't write. Rolled back at the end."""
    with engine.connect() as connection:
        connection.execute(text("SET TRANSACTION READ ONLY"))  # first statement: applies
        try:
            yield connection
        finally:
            connection.rollback()


def berlin_today(connection: Connection) -> date:
    return connection.scalar(select(func.date(func.timezone(TZ, func.now()))))


def weekly_report(connection: Connection, weeks: int, today: date) -> Report:
    monday = today - timedelta(days=today.weekday())
    mondays = [monday - timedelta(weeks=n) for n in range(weeks - 1, -1, -1)]
    new: dict[str, dict[date, int]] = {}
    totals: dict[str, int] = {}
    for name, model in COLUMNS.items():
        local = func.timezone(TZ, model.created_at)
        week = func.date(func.date_trunc("week", local)).label("week")
        rows = connection.execute(
            select(week, func.count()).where(func.date(local) >= mondays[0]).group_by(week)
        )
        counts = {row.week: row[1] for row in rows}
        new[name] = {m: counts.get(m, 0) for m in mondays}
        total = select(func.count()).select_from(model)
        if model is User:
            total = total.where(User.deleted_at.is_(None))
        totals[name] = connection.scalar(total)
    return Report(mondays, new, totals)


def format_report(report: Report) -> str:
    names = list(COLUMNS)
    header = f"{'Week from':<12}" + "".join(f"{n:>12}" for n in names)
    lines = [header, "-" * len(header)]
    for monday in report.weeks:
        cells = "".join(f"{report.new[n][monday]:>12}" for n in names)
        lines.append(f"{monday.isoformat():<12}{cells}")
    lines.append("-" * len(header))
    lines.append(f"{'All time':<12}" + "".join(f"{report.totals[n]:>12}" for n in names))
    lines.append("Weeks start Monday, Berlin time. All-time users: accounts not deleted.")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--weeks", type=int, default=4, choices=range(1, 53), metavar="1-52")
    args = parser.parse_args(argv)

    from app.db import engine  # here, so importing this module needs no database

    try:
        with read_only(engine) as connection:
            report = weekly_report(connection, args.weeks, berlin_today(connection))
    except SQLAlchemyError as exc:
        # Only the type: the text can hold the host name or user from DATABASE_URL.
        print(f"Could not read the database ({type(exc).__name__}).", file=sys.stderr)
        return 1
    print(format_report(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
