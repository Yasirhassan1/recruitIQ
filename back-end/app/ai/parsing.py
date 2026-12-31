"""The baseline resume parser: section headings, date ranges and degree names,
found with rules.

It is the fallback, and the yardstick, for the DeBERTa + CRF parser of a later
phase. Its output is a best effort: resumes come in endless layouts.
"""

import enum
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime

from app.ai.skills import find_skills
from app.ai.types import Education, Experience, ParsedResume, YearMonth
from app.models.education import EducationLevel

RULE_BASED_PARSER_VERSION = "rules-2"

# "2019 - 2021" says nothing about months: take the middle of each year.
YEAR_ONLY_MONTH = 7
MONTHS_PER_YEAR = 12
MAX_HEADING_WORDS = 5
MAX_NAME_LENGTH = 120
# How many lines above a date range may hold its job title and employer.
HEADER_LOOKBACK_LINES = 2
# Longer lines are sentences, not a job title or employer.
MAX_HEADER_WORDS = 8
# How many lines below a degree may hold the institution.
INSTITUTION_LOOKAHEAD_LINES = 2


class Section(enum.Enum):
    EXPERIENCE = enum.auto()
    EDUCATION = enum.auto()
    SKILLS = enum.auto()
    OTHER = enum.auto()


_HEADINGS: dict[Section, tuple[str, ...]] = {
    Section.EXPERIENCE: (
        "experience",
        "work experience",
        "professional experience",
        "relevant experience",
        "employment",
        "employment history",
        "work history",
        "career history",
        "internships",
        "internship experience",
    ),
    Section.EDUCATION: (
        "education",
        "academic background",
        "academics",
        "academic qualifications",
        "education and training",
        "educational background",
        "qualifications",
    ),
    Section.SKILLS: (
        "skills",
        "technical skills",
        "core skills",
        "key skills",
        "competencies",
        "core competencies",
        "tools and technologies",
        "technologies",
    ),
    # Recognized so their dates and words are not mistaken for jobs or degrees.
    Section.OTHER: (
        "summary",
        "professional summary",
        "profile",
        "objective",
        "career objective",
        "projects",
        "personal projects",
        "academic projects",
        "certifications",
        "certificates",
        "licenses and certifications",
        "awards",
        "achievements",
        "honors and awards",
        "publications",
        "languages",
        "interests",
        "hobbies",
        "references",
        "volunteer experience",
        "volunteering",
        "contact",
        "personal information",
        "activities",
        "extracurricular activities",
        "courses",
        "training",
    ),
}
_SECTION_BY_HEADING = {
    heading: section for section, headings in _HEADINGS.items() for heading in headings
}

_MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}
_MONTH_NAME = (
    r"jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?"
    r"|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"
)


def _date_pattern(prefix: str) -> str:
    return (
        rf"(?:(?P<{prefix}name>{_MONTH_NAME})\.?,?\s+"
        rf"|(?P<{prefix}num>0?[1-9]|1[0-2])\s*[/.\-]\s*)?"
        rf"(?P<{prefix}year>(?:19|20)\d{{2}})"
    )


_DATE_RANGE = re.compile(
    rf"(?<!\d){_date_pattern('s')}\s*(?:-|–|—|to|until|till)\s*"
    rf"(?:(?P<present>present|current|now|date|ongoing)|{_date_pattern('e')})(?!\d)",
    re.IGNORECASE,
)

_BULLET = re.compile(r"^\s*[•●▪◦‣*\-–]\s*")
_SEPARATORS = re.compile(r"\s+(?:at|@)\s+|\s*[|•·]\s*|\s+[-–—]\s+|,\s*")
_EDGE_PUNCTUATION = " \t,;:|-–—()[]"
_BRACKET_PAIRS = (("(", ")"), ("[", "]"))


@dataclass(frozen=True, slots=True)
class _DegreeRule:
    level: EducationLevel
    pattern: re.Pattern[str]
    # Ambiguous abbreviations ("BS", "Intermediate") count only under an
    # Education heading.
    education_section_only: bool = False


def _degree_rule(
    level: EducationLevel, pattern: str, *, exact_case: bool = False
) -> _DegreeRule:
    flags = 0 if exact_case else re.IGNORECASE
    compiled = re.compile(rf"(?<![\w.])(?:{pattern})(?![\w])", flags)
    return _DegreeRule(level, compiled, education_section_only=exact_case)


_DEGREE_RULES: tuple[_DegreeRule, ...] = (
    _degree_rule(
        EducationLevel.DOCTORATE, r"ph\.?\s?d\.?|doctor of \w+|doctorate|d\.?phil\.?"
    ),
    _degree_rule(
        EducationLevel.MASTER,
        r"master'?s?(?:\s+degree)?\s+(?:of|in)|masters|master's|m\.?\s?sc\.?"
        r"|m\.?\s?phil\.?|mba|m\.?\s?eng\.?|m\.?\s?tech\.?|m\.s\.|m\.a\.",
    ),
    _degree_rule(EducationLevel.MASTER, r"MS|MA|MCS|MSCS", exact_case=True),
    _degree_rule(
        EducationLevel.BACHELOR,
        r"bachelor'?s?(?:\s+degree)?\s+(?:of|in)|bachelors|bachelor's|b\.?\s?sc\.?"
        r"|b\.?\s?tech\.?|b\.?\s?eng\.?|bba|bscs|bsse|bsit|b\.s\.|b\.a\.|b\.e\.",
    ),
    _degree_rule(EducationLevel.BACHELOR, r"BS|BA|BE|BCS", exact_case=True),
    _degree_rule(
        EducationLevel.ASSOCIATE,
        r"associate'?s?\s+degree|associate\s+of\s+(?:arts|science|applied)",
    ),
    _degree_rule(
        EducationLevel.HIGH_SCHOOL,
        r"high school diploma|higher secondary|hssc|f\.?\s?sc\.?|a[\s-]levels?",
    ),
    _degree_rule(
        EducationLevel.HIGH_SCHOOL,
        r"SSC|Matric(?:ulation)?|Intermediate|O[\s-]Levels?|High School",
        exact_case=True,
    ),
)

_INSTITUTION = re.compile(
    r"\b(?:university|college|institute|school|academy|polytechnic|faculty)\b",
    re.IGNORECASE,
)
_FIELD_START = re.compile(
    r"^(?:'?s)?\.?\s*(?:degree\s+)?(?:in|of)?\s*\(?", re.IGNORECASE
)
_FIELD_CUT = re.compile(r"\s*(?:[,|–—(\d]|\s-\s|\s(?:from|at)\s)")


def _utc_today() -> date:
    return datetime.now(UTC).date()


class RuleBasedParser:
    """Finds sections by their headings, jobs by their date ranges, and degrees
    by their names."""

    version = RULE_BASED_PARSER_VERSION

    def __init__(self, today: Callable[[], date] = _utc_today) -> None:
        self._today = today

    def parse(self, text: str) -> ParsedResume:
        lines = [line.strip() for line in text.splitlines()]
        sections = _split_sections(lines)
        today = self._today()
        current = YearMonth(today.year, today.month)
        experiences = _find_experiences(lines, sections, current)
        return ParsedResume(
            skills=find_skills(text),
            experiences=experiences,
            education=_find_education(lines, sections),
            total_experience_years=_total_years(experiences, current),
        )


def _heading_of(line: str) -> Section | None:
    cleaned = line.strip(" \t:-–—|•*#=_").replace("&", "and")
    words = cleaned.casefold().split()
    if not words or len(words) > MAX_HEADING_WORDS:
        return None
    return _SECTION_BY_HEADING.get(" ".join(words))


def _split_sections(lines: list[str]) -> list[Section | None]:
    """The section each line belongs to; None before the first heading."""
    sections: list[Section | None] = []
    current: Section | None = None
    for line in lines:
        heading = _heading_of(line)
        if heading is not None:
            current = heading
        sections.append(current)
    return sections


def _year_month(name: str | None, number: str | None, year: str) -> YearMonth:
    if name:
        return YearMonth(int(year), _MONTHS[name[:3].casefold()])
    if number:
        return YearMonth(int(year), int(number))
    return YearMonth(int(year), YEAR_ONLY_MONTH)


def _is_content(line: str) -> bool:
    """A line that can name a job: not blank, a bullet, a heading or a date."""
    return bool(
        line
        and not _BULLET.match(line)
        and _heading_of(line) is None
        and not _DATE_RANGE.search(line)
    )


def _clean_name(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip(_EDGE_PUNCTUATION)
    # Keep a bracket that closes one in the name, as in "Sciences (LUMS)".
    for opening, closing in _BRACKET_PAIRS:
        if cleaned.count(opening) > cleaned.count(closing) and value.rstrip(
            _EDGE_PUNCTUATION.replace(closing, "")
        ).endswith(closing):
            cleaned += closing
    return cleaned[:MAX_NAME_LENGTH] or None


def _split_header(text: str) -> tuple[str | None, str | None]:
    parts = [part for part in _SEPARATORS.split(text) if part.strip()]
    if not parts:
        return None, None
    return _clean_name(parts[0]), _clean_name(parts[1]) if len(parts) > 1 else None


def _header_lines_above(lines: list[str], index: int) -> list[str]:
    """Up to HEADER_LOOKBACK_LINES short header lines right above line `index`,
    nearest first. Blank lines may sit between them; anything else (a bullet,
    a sentence, another job's dates) ends the search."""
    found: list[str] = []
    for line in reversed(lines[:index]):
        if not line:
            continue
        if not _is_content(line) or len(line.split()) > MAX_HEADER_WORDS:
            break
        found.append(line)
        if len(found) == HEADER_LOOKBACK_LINES:
            break
    return found


def _job_header(
    lines: list[str], index: int, remainder: str
) -> tuple[str | None, str | None]:
    """The title and employer for a date range on line `index`.

    Handles "Title | Employer | 2020 - 2022", "Employer  2020 - 2022" under
    the title, and dates alone under "Title | Employer" or under two lines.
    """
    above = _header_lines_above(lines, index)
    title, organization = _split_header(remainder)
    if title and above:
        # The title is on the line above; this line starts with the employer.
        return _clean_name(above[0]), title
    if title:
        return title, organization
    if not above:
        return None, None
    title, organization = _split_header(above[0])
    if organization is None and len(above) > 1:
        # "Title" over "Employer" over the dates: the title is the farther line.
        return _clean_name(above[1]), title
    return title, organization


def _ranges_in(
    line: str, current: YearMonth
) -> Iterator[tuple[YearMonth, YearMonth | None]]:
    for match in _DATE_RANGE.finditer(line):
        start = _year_month(match["sname"], match["snum"], match["syear"])
        end = (
            None
            if match["present"]
            else _year_month(match["ename"], match["enum"], match["eyear"])
        )
        if start > current or (end is not None and end < start):
            continue
        yield start, end


def _find_experiences(
    lines: list[str], sections: list[Section | None], current: YearMonth
) -> list[Experience]:
    # Dates under an Experience heading are jobs. With no such heading, take
    # dates anywhere except under another known heading or next to a degree.
    has_experience_section = Section.EXPERIENCE in sections
    experiences: list[Experience] = []
    for index, line in enumerate(lines):
        section = sections[index]
        if has_experience_section:
            if section is not Section.EXPERIENCE:
                continue
        elif section is not None or _degree_on(line, in_education_section=False):
            continue
        for start, end in _ranges_in(line, current):
            remainder = _DATE_RANGE.sub(" ", line)
            title, organization = _job_header(lines, index, remainder)
            experiences.append(Experience(title, organization, start, end))
    return experiences


def _total_years(experiences: list[Experience], current: YearMonth) -> float:
    """Years worked, counting overlapping jobs once."""
    spans = sorted(
        (job.start.index, min((job.end or current).index, current.index))
        for job in experiences
    )
    months = 0
    merged_end = -1
    for start, end in spans:
        start = max(start, merged_end + 1)
        if end >= start:
            months += end - start + 1
            merged_end = end
    return round(months / MONTHS_PER_YEAR, 1)


def _degree_on(
    line: str, *, in_education_section: bool
) -> tuple[EducationLevel, re.Match[str]] | None:
    """The highest degree named on `line`, if any."""
    best: tuple[EducationLevel, re.Match[str]] | None = None
    for rule in _DEGREE_RULES:
        if rule.education_section_only and not in_education_section:
            continue
        match = rule.pattern.search(line)
        if match and (best is None or rule.level.rank > best[0].rank):
            best = (rule.level, match)
    return best


def _field_of_study(after_degree: str) -> str | None:
    text = _FIELD_START.sub("", after_degree, count=1)
    text = _FIELD_CUT.split(text, maxsplit=1)[0]
    # "of Science in Computer Science": the subject follows the last " in ".
    text = text.rsplit(" in ", 1)[-1]
    text = re.sub(r"^(?:in|of)\s+", "", text.strip(), flags=re.IGNORECASE)
    if not re.match(r"[A-Za-z]", text):
        return None
    return _clean_name(text)


def _institution_near(
    lines: list[str], index: int, degree: re.Match[str]
) -> str | None:
    # Cut out only the degree that matched: "MS" must not vanish from "LUMS".
    line = lines[index]
    candidates = [f"{line[: degree.start()]} {line[degree.end() :]}"]
    candidates += [
        line
        for line in lines[index + 1 : index + 1 + INSTITUTION_LOOKAHEAD_LINES]
        if line and not _BULLET.match(line)
    ]
    for candidate in candidates:
        for part in _SEPARATORS.split(_DATE_RANGE.sub(" ", candidate)):
            if _INSTITUTION.search(part):
                return _clean_name(part)
    return None


def _find_education(
    lines: list[str], sections: list[Section | None]
) -> list[Education]:
    # With an Education heading, look only there; without one, anywhere, but
    # only for unambiguous degree names.
    has_education_section = Section.EDUCATION in sections
    found: list[Education] = []
    for index, line in enumerate(lines):
        in_education = sections[index] is Section.EDUCATION
        if has_education_section and not in_education:
            continue
        degree = _degree_on(line, in_education_section=in_education)
        if degree is None:
            continue
        level, match = degree
        item = Education(
            level=level,
            field=_field_of_study(line[match.end() :]),
            institution=_institution_near(lines, index, match),
        )
        if item not in found:
            found.append(item)
    return found
