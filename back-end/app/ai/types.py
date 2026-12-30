from dataclasses import dataclass, field
from typing import Protocol

from app.models.education import EducationLevel


@dataclass(frozen=True, slots=True, order=True)
class YearMonth:
    year: int
    month: int  # 1-12

    @property
    def index(self) -> int:
        """Months since year 0, for arithmetic."""
        return self.year * 12 + self.month - 1

    def __str__(self) -> str:
        return f"{self.year:04d}-{self.month:02d}"


@dataclass(frozen=True, slots=True)
class Experience:
    title: str | None
    organization: str | None
    start: YearMonth
    # None while the job is current.
    end: YearMonth | None


@dataclass(frozen=True, slots=True)
class Education:
    level: EducationLevel
    field: str | None
    institution: str | None


@dataclass(frozen=True, slots=True)
class ParsedResume:
    skills: list[str] = field(default_factory=list)
    experiences: list[Experience] = field(default_factory=list)
    education: list[Education] = field(default_factory=list)
    total_experience_years: float = 0.0

    @property
    def highest_education(self) -> EducationLevel | None:
        levels = [item.level for item in self.education]
        return max(levels, key=lambda level: level.rank) if levels else None


class ResumeParser(Protocol):
    """Turns resume text into structured data."""

    # Stored with each profile, so profiles can be rebuilt when the parser improves.
    version: str

    def parse(self, text: str) -> ParsedResume: ...
