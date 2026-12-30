import enum
import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, Enum, ForeignKey, Index, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, enum_values
from app.models.education import EducationLevel

TITLE_MAX_LENGTH = 150
LOCATION_MAX_LENGTH = 120
DESCRIPTION_MAX_LENGTH = 20_000

# JSONB on Postgres (indexable, compact); plain JSON elsewhere, e.g. SQLite in tests.
SkillList = JSON().with_variant(JSONB(), "postgresql")


class JobStatus(enum.StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    CLOSED = "closed"


class EmploymentType(enum.StrEnum):
    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    CONTRACT = "contract"
    INTERNSHIP = "internship"
    TEMPORARY = "temporary"


class WorkplaceType(enum.StrEnum):
    ON_SITE = "on_site"
    REMOTE = "remote"
    HYBRID = "hybrid"


class Job(Base):
    __tablename__ = "jobs"
    __table_args__ = (
        # The recruiter's job list: filtered by owner, newest first.
        Index("ix_jobs_recruiter_id_created_at", "recruiter_id", "created_at"),
        # The candidate job board: published jobs, most recently published first.
        # Also serves any lookup by status alone (leading column).
        Index("ix_jobs_status_published_at", "status", "published_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # RESTRICT: a recruiter with jobs (and, later, applicants) must not vanish silently.
    recruiter_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )
    title: Mapped[str] = mapped_column(String(TITLE_MAX_LENGTH))
    description: Mapped[str] = mapped_column(Text)
    location: Mapped[str | None] = mapped_column(String(LOCATION_MAX_LENGTH))
    employment_type: Mapped[EmploymentType] = mapped_column(
        Enum(EmploymentType, name="employment_type", values_callable=enum_values)
    )
    workplace_type: Mapped[WorkplaceType] = mapped_column(
        Enum(WorkplaceType, name="workplace_type", values_callable=enum_values)
    )
    required_skills: Mapped[list[str]] = mapped_column(SkillList, default=list)
    min_experience_years: Mapped[int | None]
    # The lowest degree the job asks for; None when it asks for none.
    required_education: Mapped[EducationLevel | None] = mapped_column(
        Enum(EducationLevel, name="education_level", values_callable=enum_values)
    )
    status: Mapped[JobStatus] = mapped_column(
        Enum(JobStatus, name="job_status", values_callable=enum_values),
        default=JobStatus.DRAFT,
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
