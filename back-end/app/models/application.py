import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, enum_values
from app.models.application_score import ApplicationScore
from app.models.job import Job
from app.models.resume import Resume
from app.models.user import User


class ApplicationStatus(enum.StrEnum):
    """The ATS pipeline stages. Every application starts as NEW."""

    NEW = "new"
    AI_SCREENED = "ai_screened"
    SHORTLISTED = "shortlisted"
    REJECTED = "rejected"
    HIRED = "hired"


# Moves a recruiter may make by hand, from each stage. AI_SCREENED is set by the
# screening module only, and HIRED is final.
MANUAL_TRANSITIONS: dict[ApplicationStatus, tuple[ApplicationStatus, ...]] = {
    ApplicationStatus.NEW: (ApplicationStatus.SHORTLISTED, ApplicationStatus.REJECTED),
    ApplicationStatus.AI_SCREENED: (
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.REJECTED,
    ),
    ApplicationStatus.SHORTLISTED: (
        ApplicationStatus.HIRED,
        ApplicationStatus.REJECTED,
    ),
    # Reconsidering a rejection returns the candidate to the shortlist.
    ApplicationStatus.REJECTED: (ApplicationStatus.SHORTLISTED,),
    ApplicationStatus.HIRED: (),
}


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        # A candidate applies to a job at most once; also serves lookups by job.
        UniqueConstraint(
            "job_id", "candidate_id", name="uq_applications_job_id_candidate_id"
        ),
        # A candidate's own list, newest first.
        Index("ix_applications_candidate_id_created_at", "candidate_id", "created_at"),
        # "Is this resume used?" before a candidate deletes it.
        Index("ix_applications_resume_id", "resume_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # RESTRICT: applications are hiring records; deleting a job or account must
    # not silently erase them.
    job_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("jobs.id", ondelete="RESTRICT")
    )
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )
    # The resume sent with the application. RESTRICT keeps it while the
    # application exists. Null only for applications made before resumes existed.
    resume_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("resumes.id", ondelete="RESTRICT")
    )
    status: Mapped[ApplicationStatus] = mapped_column(
        Enum(
            ApplicationStatus,
            name="application_status",
            values_callable=enum_values,
        ),
        default=ApplicationStatus.NEW,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    job: Mapped[Job] = relationship(lazy="raise")
    candidate: Mapped[User] = relationship(lazy="raise")
    resume: Mapped[Resume | None] = relationship(lazy="raise")
    # Written by the AI worker only.
    score: Mapped[ApplicationScore | None] = relationship(lazy="raise", viewonly=True)
