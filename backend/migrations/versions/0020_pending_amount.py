"""Allow a pending recurring occurrence to carry a reviewed amount."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0020_pending_amount"
down_revision: str | None = "0019_minimum_balance_buffer"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CONSTRAINT = "ck_expected_occurrences_pending_automatic"


def upgrade() -> None:
    op.drop_constraint(CONSTRAINT, "expected_occurrences", type_="check")


def downgrade() -> None:
    constraint = "source_kind = 'one_off' OR NOT (status = 'pending' AND manually_modified)"
    if op.get_bind().scalar(
        sa.text(f"SELECT EXISTS (SELECT 1 FROM expected_occurrences WHERE NOT ({constraint}))")
    ):
        raise RuntimeError("Pending amount overrides cannot be represented by the previous schema")
    op.create_check_constraint(CONSTRAINT, "expected_occurrences", constraint)
