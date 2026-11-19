"""notes tablosu ve created_at dizini.

Revizyon: 0001 (onceki: yok)
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "notes",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("text", sa.String(), nullable=False),
        sa.Column("created_at", sa.String(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notes")),
    )
    op.create_index("idx_notes_created_at", "notes", ["created_at"], unique=False)


def downgrade() -> None:
    # Ileri-only (ADR 0013): geri donus yedekten; hatali goc yeni bir gocle duzeltilir.
    raise NotImplementedError("ileri-only goc: geri alma yok")
