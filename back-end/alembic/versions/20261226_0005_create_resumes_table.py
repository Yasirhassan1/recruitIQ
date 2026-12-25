"""create resumes table and link applications to resumes

Revision ID: 0005_create_resumes
Revises: 0004_create_applications
Create Date: 2026-12-26
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005_create_resumes"
down_revision: str | None = "0004_create_applications"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

resume_format = sa.Enum("pdf", "docx", name="resume_format")


def upgrade() -> None:
    op.create_table(
        "resumes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_format", resume_format, nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("storage_path", sa.String(length=512), nullable=False),
        sa.Column("extracted_text", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["candidate_id"],
            ["users.id"],
            name=op.f("fk_resumes_candidate_id_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_resumes")),
        sa.UniqueConstraint("storage_path", name=op.f("uq_resumes_storage_path")),
    )
    op.create_index(
        "ix_resumes_candidate_id_created_at",
        "resumes",
        ["candidate_id", "created_at"],
    )

    # Nullable: applications made before resumes existed have none.
    with op.batch_alter_table("applications") as batch:
        batch.add_column(sa.Column("resume_id", sa.Uuid(), nullable=True))
        batch.create_foreign_key(
            op.f("fk_applications_resume_id_resumes"),
            "resumes",
            ["resume_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.create_index("ix_applications_resume_id", ["resume_id"])

    if op.get_context().dialect.name == "postgresql":
        # See 0001: denies Supabase's auto-generated REST API; the backend is unaffected.
        op.execute("ALTER TABLE resumes ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    with op.batch_alter_table("applications") as batch:
        batch.drop_index("ix_applications_resume_id")
        batch.drop_constraint(
            op.f("fk_applications_resume_id_resumes"), type_="foreignkey"
        )
        batch.drop_column("resume_id")
    op.drop_index("ix_resumes_candidate_id_created_at", table_name="resumes")
    op.drop_table("resumes")
    resume_format.drop(op.get_bind(), checkfirst=True)
