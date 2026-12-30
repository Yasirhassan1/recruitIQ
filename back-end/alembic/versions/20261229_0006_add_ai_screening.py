"""add AI screening tables and the education a job requires

Resume profiles, application scores and the AI task queue.

Revision ID: 0006_add_ai_screening
Revises: 0005_create_resumes
Create Date: 2026-12-29
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0006_add_ai_screening"
down_revision: str | None = "0005_create_resumes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

EDUCATION_LEVELS = ("high_school", "associate", "bachelor", "master", "doctorate")
education_level = sa.Enum(*EDUCATION_LEVELS, name="education_level")
# Two tables use the type: it is created once, explicitly, so neither table
# creates it again on Postgres.
education_column_type = education_level.with_variant(
    postgresql.ENUM(*EDUCATION_LEVELS, name="education_level", create_type=False),
    "postgresql",
)
ai_task_kind = sa.Enum("parse_resume", "score_application", name="ai_task_kind")
ai_task_status = sa.Enum("pending", "running", "done", "failed", name="ai_task_status")
json_document = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            name,
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        )
        for name in ("created_at", "updated_at")
    ]


def upgrade() -> None:
    education_level.create(op.get_bind(), checkfirst=True)

    with op.batch_alter_table("jobs") as batch:
        batch.add_column(
            sa.Column("required_education", education_column_type, nullable=True)
        )

    op.create_table(
        "resume_profiles",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("resume_id", sa.Uuid(), nullable=False),
        sa.Column("skills", json_document, nullable=False),
        sa.Column("experiences", json_document, nullable=False),
        sa.Column("education", json_document, nullable=False),
        sa.Column("highest_education", education_column_type, nullable=True),
        sa.Column("total_experience_years", sa.Float(), nullable=False),
        sa.Column("parser_version", sa.String(length=50), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["resume_id"],
            ["resumes.id"],
            name=op.f("fk_resume_profiles_resume_id_resumes"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_resume_profiles")),
        sa.UniqueConstraint("resume_id", name=op.f("uq_resume_profiles_resume_id")),
    )

    op.create_table(
        "application_scores",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("application_id", sa.Uuid(), nullable=False),
        sa.Column("overall", sa.Integer(), nullable=False),
        sa.Column("skills", sa.Integer(), nullable=True),
        sa.Column("experience", sa.Integer(), nullable=True),
        sa.Column("education", sa.Integer(), nullable=True),
        sa.Column("semantic", sa.Integer(), nullable=False),
        sa.Column("weights", json_document, nullable=False),
        sa.Column("explanation", json_document, nullable=False),
        sa.Column("scorer_version", sa.String(length=50), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["application_id"],
            ["applications.id"],
            name=op.f("fk_application_scores_application_id_applications"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_application_scores")),
        sa.UniqueConstraint(
            "application_id", name=op.f("uq_application_scores_application_id")
        ),
    )

    op.create_table(
        "ai_tasks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("kind", ai_task_kind, nullable=False),
        sa.Column("target_id", sa.Uuid(), nullable=False),
        sa.Column("status", ai_task_status, nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("run_after", sa.DateTime(timezone=True), nullable=False),
        sa.Column("locked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.String(length=200), nullable=True),
        *_timestamps(),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ai_tasks")),
    )
    op.create_index("ix_ai_tasks_status_run_after", "ai_tasks", ["status", "run_after"])
    op.create_index("ix_ai_tasks_target_id_kind", "ai_tasks", ["target_id", "kind"])

    if op.get_context().dialect.name == "postgresql":
        # See 0001: denies Supabase's auto-generated REST API; the backend is unaffected.
        for table in ("resume_profiles", "application_scores", "ai_tasks"):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_ai_tasks_target_id_kind", table_name="ai_tasks")
    op.drop_index("ix_ai_tasks_status_run_after", table_name="ai_tasks")
    op.drop_table("ai_tasks")
    op.drop_table("application_scores")
    op.drop_table("resume_profiles")
    with op.batch_alter_table("jobs") as batch:
        batch.drop_column("required_education")

    bind = op.get_bind()
    for enum_type in (ai_task_status, ai_task_kind, education_level):
        enum_type.drop(bind, checkfirst=True)
