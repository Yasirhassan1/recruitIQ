import uuid

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.schemas.application import (
    ApplicantResponse,
    ApplicationResponse,
    StageCounts,
)


class JobCounts(BaseModel):
    """The recruiter's jobs per status."""

    draft: int = 0
    published: int = 0
    closed: int = 0

    @computed_field
    @property
    def total(self) -> int:
        return self.draft + self.published + self.closed


class DashboardJob(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str


class DashboardApplicant(ApplicantResponse):
    """An applicant listed across jobs, so it names the job applied to."""

    job: DashboardJob


class RecruiterDashboard(BaseModel):
    jobs: JobCounts
    pipeline: StageCounts = Field(
        description="Applicants per stage, across all of the recruiter's jobs"
    )
    top_matches: list[DashboardApplicant] = Field(
        description=(
            "Best AI matches still awaiting a decision (New or AI Screened), "
            "on published jobs, best first"
        )
    )
    recent_applicants: list[DashboardApplicant] = Field(
        description="The latest applications to any of the recruiter's jobs"
    )


class ResumeSummary(BaseModel):
    count: int
    limit: int = Field(description="How many resumes a candidate may keep")


class CandidateDashboard(BaseModel):
    applications: StageCounts = Field(
        description="The candidate's applications per stage"
    )
    recent_applications: list[ApplicationResponse]
    resumes: ResumeSummary
