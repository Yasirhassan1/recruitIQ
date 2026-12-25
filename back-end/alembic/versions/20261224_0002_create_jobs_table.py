"""create jobs table

Revision ID: 0002_create_jobs
Revises: 0001_create_users
Create Date: 2026-12-24
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002_create_jobs"
down_revision: str | None = "0001_create_users"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

job_status = sa.Enum("draft", "published", "closed", name="job_status")
employment_type = sa.Enum(
    "full_time",
    "part_time",
    "contract",
    "internship",
    "temporary",
    name="employment_type",
)
workplace_type = sa.Enum("on_site", "remote", "hybrid", name="workplace_type")
skill_list = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "jobs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("recruiter_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=150), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("location", sa.String(length=120), nullable=True),
        sa.Column("employment_type", employment_type, nullable=False),
        sa.Column("workplace_type", workplace_type, nullable=False),
        sa.Column("required_skills", skill_list, nullable=False),
        sa.Column("min_experience_years", sa.Integer(), nullable=True),
        sa.Column("status", job_status, nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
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
            ["recruiter_id"],
            ["users.id"],
            name=op.f("fk_jobs_recruiter_id_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_jobs")),
    )
    op.create_index(
        "ix_jobs_recruiter_id_created_at", "jobs", ["recruiter_id", "created_at"]
    )
    op.create_index("ix_jobs_status", "jobs", ["status"])

    if op.get_context().dialect.name == "postgresql":
        # See 0001: denies Supabase's auto-generated REST API; the backend is unaffected.
        op.execute("ALTER TABLE jobs ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_jobs_status", table_name="jobs")
    op.drop_index("ix_jobs_recruiter_id_created_at", table_name="jobs")
    op.drop_table("jobs")
    bind = op.get_bind()
    for enum_type in (job_status, employment_type, workplace_type):
        enum_type.drop(bind, checkfirst=True)
