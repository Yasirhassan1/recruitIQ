from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

from app.models.education import EducationLevel
from app.schemas.candidate_profile import CandidateProfileResponse


class ScreeningState(StrEnum):
    COMPLETE = "complete"
    IN_PROGRESS = "in_progress"
    # Gave up after its retries; nothing more will happen on its own.
    FAILED = "failed"
    # Nothing to screen: the application was sent without a resume.
    UNAVAILABLE = "unavailable"


class ExperienceItem(BaseModel):
    title: str | None
    organization: str | None
    start: str = Field(description="YYYY-MM")
    end: str | None = Field(description="YYYY-MM; null while current")


class EducationItem(BaseModel):
    level: EducationLevel
    field: str | None
    institution: str | None


class ResumeProfileResponse(BaseModel):
    """What AI screening extracted from a resume."""

    model_config = ConfigDict(from_attributes=True)

    skills: list[str]
    experiences: list[ExperienceItem]
    education: list[EducationItem]
    highest_education: EducationLevel | None
    total_experience_years: float
    parsed_at: datetime = Field(validation_alias="updated_at")


class ResumeProfileStatus(BaseModel):
    state: ScreeningState
    profile: ResumeProfileResponse | None = None


class ScoreWeights(BaseModel):
    """The share of the overall score each part had; a part the job does not
    ask for is null, and the others' shares grow to fill its place."""

    skills: float | None = None
    experience: float | None = None
    education: float | None = None
    semantic: float | None = None


class ScoreExplanation(BaseModel):
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    candidate_years: float | None = None
    required_years: int | None = None
    candidate_education: EducationLevel | None = None
    required_education: EducationLevel | None = None
    similarity: float | None = Field(
        default=None, description="Raw cosine similarity of resume and job"
    )


class ApplicationScoreResponse(BaseModel):
    """How well an applicant matches the job, with each part 0-100. A part is
    null when the job sets no such requirement."""

    model_config = ConfigDict(from_attributes=True)

    overall: int
    skills: int | None
    experience: int | None
    education: int | None
    semantic: int
    weights: ScoreWeights
    explanation: ScoreExplanation
    scored_at: datetime = Field(validation_alias="updated_at")


class ApplicantScreening(BaseModel):
    """Everything the recruiter's applicant panel shows: the AI screening and
    what the candidate wrote about themselves."""

    state: ScreeningState
    score: ApplicationScoreResponse | None = None
    profile: ResumeProfileResponse | None = None
    candidate_profile: CandidateProfileResponse = Field(
        default_factory=CandidateProfileResponse,
        description="What the candidate wrote about themselves; fields may be null",
    )
