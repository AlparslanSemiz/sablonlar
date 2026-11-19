"""${message}

Revizyon: ${up_revision} (onceki: ${down_revision | comma,n})
"""

import sqlalchemy as sa
from alembic import op

revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}


def upgrade() -> None:
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    # Ileri-only (ADR 0013): geri donus yedekten; hatali goc yeni bir gocle duzeltilir.
    raise NotImplementedError("ileri-only goc: geri alma yok")
