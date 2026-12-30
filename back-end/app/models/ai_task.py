import enum
import uuid
from datetime import UTC, datetime

from sqlalchemy import DateTime, Enum, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, enum_values

LAST_ERROR_MAX_LENGTH = 200


def utc_now() -> datetime:
    return datetime.now(UTC)


class AiTaskKind(enum.StrEnum):
    PARSE_RESUME = "parse_resume"  # target: a resume
    SCORE_APPLICATION = "score_application"  # target: an application


class AiTaskStatus(enum.StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    DONE = "done"
    FAILED = "failed"


class AiTask(Base):
    """A unit of background AI work, run by the worker process (`app.worker`).

    Rows are added in the same transaction as the change that needs them, so
    work is never lost when a request fails after committing.
    """

    __tablename__ = "ai_tasks"
    __table_args__ = (
        # The worker's claim query: the oldest due pending task.
        Index("ix_ai_tasks_status_run_after", "status", "run_after"),
        # "Is there already a pending task for this target?"
        Index("ix_ai_tasks_target_id_kind", "target_id", "kind"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kind: Mapped[AiTaskKind] = mapped_column(
        Enum(AiTaskKind, name="ai_task_kind", values_callable=enum_values)
    )
    # Not a foreign key: it points at a resume or an application, by kind. A
    # task whose target was deleted finishes without doing anything.
    target_id: Mapped[uuid.UUID]
    status: Mapped[AiTaskStatus] = mapped_column(
        Enum(AiTaskStatus, name="ai_task_status", values_callable=enum_values),
        default=AiTaskStatus.PENDING,
    )
    attempts: Mapped[int] = mapped_column(default=0)
    # Set from Python, not the database clock, so comparisons stay consistent.
    run_after: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now
    )
    locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # The exception type only: messages can quote resume text.
    last_error: Mapped[str | None] = mapped_column(String(LAST_ERROR_MAX_LENGTH))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
