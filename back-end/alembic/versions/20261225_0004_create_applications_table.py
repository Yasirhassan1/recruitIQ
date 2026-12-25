"""create applications table

Revision ID: 0004_create_applications
Revises: 0003_index_published_jobs
Create Date: 2026-12-25
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_create_applications"
down_revision: str | None = "0003_index_published_jobs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

application_status = sa.Enum(
    "new",
    "ai_screened",
    "shortlisted",
    "rejected",
    "hired",
    name="application_status",
)


def upgrade() -> None:
    op.create_table(
        "applications",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("job_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("status", application_status, nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["job_id"],
            ["jobs.id"],
            name=op.f("fk_applications_job_id_jobs"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["candidate_id"],
            ["users.id"],
            name=op.f("fk_applications_candidate_id_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_applications")),
        sa.UniqueConstraint(
            "job_id", "candidate_id", name="uq_applications_job_id_candidate_id"
        ),
    )
    op.create_index(
        "ix_applications_candidate_id_created_at",
        "applications",
        ["candidate_id", "created_at"],
    )

    if op.get_context().dialect.name == "postgresql":
        # See 0001: denies Supabase's auto-generated REST API; the backend is unaffected.
        op.execute("ALTER TABLE applications ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_applications_candidate_id_created_at", table_name="applications")
    op.drop_table("applications")
    application_status.drop(op.get_bind(), checkfirst=True)
