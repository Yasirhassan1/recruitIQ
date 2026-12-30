import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, Enum, Float, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, enum_values
from app.models.education import EducationLevel

VERSION_MAX_LENGTH = 50

# JSONB on Postgres; plain JSON elsewhere, e.g. SQLite in tests.
JsonDocument = JSON().with_variant(JSONB(), "postgresql")


class ResumeProfile(Base):
    """What the parser extracted from a resume. Sensitive, like the resume text:
    never log its contents."""

    __tablename__ = "resume_profiles"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # CASCADE: a profile is derived data and goes with its resume.
    resume_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("resumes.id", ondelete="CASCADE"), unique=True
    )
    skills: Mapped[list[str]] = mapped_column(JsonDocument, default=list)
    # Each item: {"title", "organization", "start", "end"}; dates are "YYYY-MM".
    experiences: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonDocument, default=list
    )
    # Each item: {"level", "field", "institution"}.
    education: Mapped[list[dict[str, Any]]] = mapped_column(JsonDocument, default=list)
    highest_education: Mapped[EducationLevel | None] = mapped_column(
        Enum(EducationLevel, name="education_level", values_callable=enum_values)
    )
    total_experience_years: Mapped[float] = mapped_column(Float, default=0.0)
    # Which parser produced this, so profiles can be rebuilt when it improves.
    parser_version: Mapped[str] = mapped_column(String(VERSION_MAX_LENGTH))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
