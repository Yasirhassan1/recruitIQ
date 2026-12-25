import pytest
from pydantic import ValidationError

from app.schemas.job import JobInput, JobListFilters, JobSort
from tests.conftest import VALID_DESCRIPTION

VALID = {
    "title": "  Frontend Engineer  ",
    "description": VALID_DESCRIPTION,
    "employment_type": "full_time",
    "workplace_type": "hybrid",
}


def _input(**overrides: object) -> JobInput:
    return JobInput.model_validate({**VALID, **overrides})


def test_minimal_job_gets_defaults_and_trimmed_title() -> None:
    job = _input()

    assert job.title == "Frontend Engineer"
    assert job.location is None
    assert job.required_skills == []
    assert job.min_experience_years is None


def test_skills_are_trimmed_and_deduplicated_case_insensitively() -> None:
    job = _input(required_skills=[" React ", "react", "TypeScript", "REACT", "Node.js"])

    assert job.required_skills == ["React", "TypeScript", "Node.js"]


def test_blank_location_becomes_none() -> None:
    assert _input(location="   ").location is None
    assert _input(location=" Skardu ").location == "Skardu"


@pytest.mark.parametrize(
    ("overrides", "field"),
    [
        ({"title": "ab"}, "title"),
        ({"title": "x" * 151}, "title"),
        ({"description": "too short"}, "description"),
        ({"description": "x" * 20_001}, "description"),
        ({"location": "x" * 121}, "location"),
        ({"employment_type": "freelance"}, "employment_type"),
        ({"workplace_type": "moon"}, "workplace_type"),
        ({"required_skills": [""]}, "required_skills"),
        ({"required_skills": ["x" * 51]}, "required_skills"),
        ({"required_skills": [f"skill{i}" for i in range(31)]}, "required_skills"),
        ({"min_experience_years": -1}, "min_experience_years"),
        ({"min_experience_years": 51}, "min_experience_years"),
        ({"status": "published"}, "status"),
        ({"recruiter_id": "00000000-0000-0000-0000-000000000000"}, "recruiter_id"),
    ],
)
def test_invalid_input_is_rejected(overrides: dict[str, object], field: str) -> None:
    with pytest.raises(ValidationError) as excinfo:
        _input(**overrides)

    assert field in {str(error["loc"][0]) for error in excinfo.value.errors()}


@pytest.mark.parametrize(
    "missing", ["title", "description", "employment_type", "workplace_type"]
)
def test_required_fields(missing: str) -> None:
    data = dict(VALID)
    del data[missing]

    with pytest.raises(ValidationError):
        JobInput.model_validate(data)


def test_list_filters_defaults_and_blank_search() -> None:
    filters = JobListFilters(search="   ")

    assert filters.search is None
    assert filters.status is None
    assert filters.sort is JobSort.NEWEST
