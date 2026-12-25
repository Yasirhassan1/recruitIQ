"""index published jobs for the candidate job board

Revision ID: 0003_index_published_jobs
Revises: 0002_create_jobs
Create Date: 2026-12-24
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003_index_published_jobs"
down_revision: str | None = "0002_create_jobs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The composite index also covers lookups by status alone, so it replaces
    # the single-column one rather than sitting beside it.
    op.create_index("ix_jobs_status_published_at", "jobs", ["status", "published_at"])
    op.drop_index("ix_jobs_status", table_name="jobs")


def downgrade() -> None:
    op.create_index("ix_jobs_status", "jobs", ["status"])
    op.drop_index("ix_jobs_status_published_at", table_name="jobs")
