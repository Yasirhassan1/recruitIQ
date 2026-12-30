import uuid
from datetime import datetime
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.models.application import MANUAL_TRANSITIONS, ApplicationStatus
from app.models.job import EmploymentType, JobStatus, WorkplaceType
from app.schemas.common import SearchText
from app.schemas.resume import ResumeResponse
from app.schemas.screening import ScreeningState


class ApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    job_id: uuid.UUID
    resume_id: uuid.UUID


class ApplicationJobSummary(BaseModel):
    """Enough of the job to list an application, even after the job closes."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    location: str | None
    employment_type: EmploymentType
    workplace_type: WorkplaceType
    # Not sent: candidates need only `is_open`, not draft/closed bookkeeping.
    status: JobStatus = Field(exclude=True)

    @computed_field
    @property
    def is_open(self) -> bool:
        return self.status is JobStatus.PUBLISHED


class ApplicationResponse(BaseModel):
    """An application as its candidate sees it."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: ApplicationStatus
    applied_at: datetime = Field(validation_alias="created_at")
    updated_at: datetime
    job: ApplicationJobSummary
    resume: ResumeResponse | None


class ApplicationListFilters(BaseModel):
    job_id: uuid.UUID | None = None


# --- Recruiter side: the applicants of one job ---------------------------------


class ApplicantCandidate(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str


class ApplicantResponse(BaseModel):
    """An application as the recruiter who owns the job sees it."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: ApplicationStatus
    applied_at: datetime = Field(validation_alias="created_at")
    updated_at: datetime
    candidate: ApplicantCandidate
    resume: ResumeResponse | None
    match_score: int | None = Field(
        default=None, description="Overall AI match, 0-100; null until scored"
    )
    screening: ScreeningState = ScreeningState.IN_PROGRESS

    @computed_field
    @property
    def next_statuses(self) -> list[ApplicationStatus]:
        """The stages this applicant can be moved to by hand, in menu order."""
        return list(MANUAL_TRANSITIONS[self.status])


class ApplicantSort(StrEnum):
    NEWEST = "-applied_at"
    OLDEST = "applied_at"
    NAME = "name"
    # Highest AI match first; applicants not yet scored come last.
    BEST_MATCH = "-match_score"


class ApplicantFilters(BaseModel):
    status: ApplicationStatus | None = None
    search: SearchText = None
    sort: ApplicantSort = ApplicantSort.NEWEST


class StageCounts(BaseModel):
    """Applicants per stage, for the pipeline tabs."""

    new: int = 0
    ai_screened: int = 0
    shortlisted: int = 0
    rejected: int = 0
    hired: int = 0

    @computed_field
    @property
    def total(self) -> int:
        return (
            self.new + self.ai_screened + self.shortlisted + self.rejected + self.hired
        )


class StageUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Only stages a recruiter may choose; AI_SCREENED and NEW are rejected here.
    status: Literal[
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.REJECTED,
        ApplicationStatus.HIRED,
    ]
