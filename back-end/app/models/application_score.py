import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.resume_profile import VERSION_MAX_LENGTH, JsonDocument


class ApplicationScore(Base):
    """How well an application matches its job, with the parts that make up the
    overall score. Every score is 0-100."""

    __tablename__ = "application_scores"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), unique=True
    )
    overall: Mapped[int]
    # A part is null when the job sets no such requirement (no skills listed,
    # no minimum years, no degree); its weight then goes to the other parts.
    skills: Mapped[int | None]
    experience: Mapped[int | None]
    education: Mapped[int | None]
    semantic: Mapped[int]
    # The weights used, e.g. {"skills": 0.45, ...}, so old scores stay explainable.
    weights: Mapped[dict[str, float]] = mapped_column(JsonDocument)
    # Matched and missing skills, years compared, and so on.
    explanation: Mapped[dict[str, Any]] = mapped_column(JsonDocument)
    scorer_version: Mapped[str] = mapped_column(String(VERSION_MAX_LENGTH))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
