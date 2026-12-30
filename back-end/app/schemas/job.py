import uuid
from datetime import datetime
from enum import StrEnum
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)

from app.models.education import EducationLevel
from app.models.job import (
    DESCRIPTION_MAX_LENGTH,
    LOCATION_MAX_LENGTH,
    TITLE_MAX_LENGTH,
    EmploymentType,
    JobStatus,
    WorkplaceType,
)
from app.schemas.common import SearchText, blank_to_none

TITLE_MIN_LENGTH = 3
DESCRIPTION_MIN_LENGTH = 30
SKILL_MAX_LENGTH = 50
MAX_SKILLS = 30
MAX_EXPERIENCE_YEARS = 50

Skill = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=SKILL_MAX_LENGTH),
]


def _dedupe_case_insensitive(skills: list[str]) -> list[str]:
    """Keep the first spelling of each skill, preserving the recruiter's order."""
    seen: set[str] = set()
    unique: list[str] = []
    for skill in skills:
        key = skill.casefold()
        if key not in seen:
            seen.add(key)
            unique.append(skill)
    return unique


class JobInput(BaseModel):
    """Body for creating a job and for replacing one (PUT)."""

    model_config = ConfigDict(extra="forbid")

    title: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True,
            min_length=TITLE_MIN_LENGTH,
            max_length=TITLE_MAX_LENGTH,
        ),
    ]
    description: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True,
            min_length=DESCRIPTION_MIN_LENGTH,
            max_length=DESCRIPTION_MAX_LENGTH,
        ),
    ]
    location: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, max_length=LOCATION_MAX_LENGTH),
        AfterValidator(blank_to_none),
    ] = None
    employment_type: EmploymentType
    workplace_type: WorkplaceType
    required_skills: Annotated[
        list[Skill],
        Field(max_length=MAX_SKILLS),
        AfterValidator(_dedupe_case_insensitive),
    ] = Field(default_factory=list)
    min_experience_years: Annotated[
        int | None, Field(ge=0, le=MAX_EXPERIENCE_YEARS)
    ] = None
    required_education: EducationLevel | None = None


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    location: str | None
    employment_type: EmploymentType
    workplace_type: WorkplaceType
    required_skills: list[str]
    min_experience_years: int | None
    required_education: EducationLevel | None
    status: JobStatus
    published_at: datetime | None
    closed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class JobSort(StrEnum):
    """`-` prefix means descending."""

    NEWEST = "-created_at"
    OLDEST = "created_at"
    RECENTLY_UPDATED = "-updated_at"
    TITLE_ASC = "title"
    TITLE_DESC = "-title"


class JobListFilters(BaseModel):
    status: JobStatus | None = None
    search: SearchText = None
    sort: JobSort = JobSort.NEWEST


class PublishedJobResponse(BaseModel):
    """A job as candidates see it: no draft or internal bookkeeping fields."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    location: str | None
    employment_type: EmploymentType
    workplace_type: WorkplaceType
    required_skills: list[str]
    min_experience_years: int | None
    required_education: EducationLevel | None
    published_at: datetime


class PublishedJobSort(StrEnum):
    NEWEST = "-published_at"
    TITLE_ASC = "title"


class PublishedJobFilters(BaseModel):
    search: SearchText = None
    employment_type: EmploymentType | None = None
    workplace_type: WorkplaceType | None = None
    sort: PublishedJobSort = PublishedJobSort.NEWEST
