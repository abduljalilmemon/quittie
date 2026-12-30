"""split by shares: expense_shares.weight

Revision ID: 787eee481590
Revises: 17b4188e4f21
Create Date: 2026-12-30 01:00:00.000000

Upgrade: adds a nullable weight (1 to 10,000) and the split type "shares". Existing
expenses don't change. Downgrade: shares expenses become "exact" with the same cents
(the weights are dropped, no cent is lost).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "787eee481590"
down_revision: str | None = "17b4188e4f21"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("expense_shares", sa.Column("weight", sa.Integer(), nullable=True))
    op.create_check_constraint(
        op.f("ck_expense_shares_weight_in_range"), "expense_shares", "weight BETWEEN 1 AND 10000"
    )
    op.drop_constraint(op.f("ck_expenses_known_split_type"), "expenses", type_="check")
    op.create_check_constraint(
        op.f("ck_expenses_known_split_type"),
        "expenses",
        "split_type IN ('equal', 'exact', 'shares')",
    )


def downgrade() -> None:
    op.execute("UPDATE expenses SET split_type = 'exact' WHERE split_type = 'shares'")
    op.drop_constraint(op.f("ck_expenses_known_split_type"), "expenses", type_="check")
    op.create_check_constraint(
        op.f("ck_expenses_known_split_type"), "expenses", "split_type IN ('equal', 'exact')"
    )
    op.drop_constraint(op.f("ck_expense_shares_weight_in_range"), "expense_shares", type_="check")
    op.drop_column("expense_shares", "weight")
