import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.models.education import EducationLevel
from app.models.job import EmploymentType, Job, JobStatus, WorkplaceType
from app.models.user import User, UserRole
from tests.conftest import JobFactory, UserFactory
from tests.helpers import auth_headers

BOARD_URL = "/api/v1/jobs"
BASE_TIME = datetime(2026, 12, 1, tzinfo=UTC)


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", role=UserRole.CANDIDATE)


@pytest.fixture
def headers(client: TestClient, candidate: User) -> dict[str, str]:
    return auth_headers(client, candidate.email)


@pytest.fixture
def publish(job_factory: JobFactory, recruiter: User):
    """Create a published job; `days` orders them by publication date."""

    def create(title: str, days: int = 0, **overrides: object) -> Job:
        return job_factory(
            recruiter,
            title=title,
            status=JobStatus.PUBLISHED,
            published_at=BASE_TIME + timedelta(days=days),
            **overrides,
        )

    return create


def _titles(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [job["title"] for job in response.json()["items"]]


class TestAccessControl:
    @pytest.mark.parametrize("path", [BOARD_URL, f"{BOARD_URL}/{uuid.uuid4()}"])
    def test_anonymous_requests_get_401(self, client: TestClient, path: str) -> None:
        assert client.get(path).status_code == 401

    @pytest.mark.parametrize("path", [BOARD_URL, f"{BOARD_URL}/{uuid.uuid4()}"])
    def test_recruiters_get_403(
        self, client: TestClient, recruiter: User, path: str
    ) -> None:
        response = client.get(path, headers=auth_headers(client, recruiter.email))

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "permission_denied"


class TestSearch:
    def test_lists_only_published_jobs_from_every_recruiter(
        self,
        client: TestClient,
        headers: dict[str, str],
        publish,
        job_factory: JobFactory,
        recruiter: User,
        user_factory: UserFactory,
    ) -> None:
        publish("Frontend Engineer", days=1)
        other = user_factory(email="omar@example.com", role=UserRole.RECRUITER)
        job_factory(
            other,
            title="Data Analyst",
            status=JobStatus.PUBLISHED,
            published_at=BASE_TIME,
        )
        job_factory(recruiter, title="Hidden Draft", status=JobStatus.DRAFT)
        job_factory(
            recruiter,
            title="Old Closed",
            status=JobStatus.CLOSED,
            published_at=BASE_TIME,
            closed_at=BASE_TIME,
        )

        response = client.get(BOARD_URL, headers=headers)

        assert _titles(response) == ["Frontend Engineer", "Data Analyst"]
        assert response.json()["total"] == 2

    def test_returns_only_candidate_facing_fields(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        job = publish(
            "Frontend Engineer",
            location="Skardu",
            min_experience_years=2,
            required_education=EducationLevel.BACHELOR,
        )

        item = client.get(BOARD_URL, headers=headers).json()["items"][0]
        published_at = datetime.fromisoformat(item.pop("published_at"))

        # SQLite drops the timezone that Postgres keeps, so compare the instant.
        assert published_at.replace(tzinfo=UTC) == BASE_TIME
        assert item == {
            "id": str(job.id),
            "title": "Frontend Engineer",
            "description": job.description,
            "location": "Skardu",
            "employment_type": "full_time",
            "workplace_type": "remote",
            "required_skills": ["React", "TypeScript"],
            "min_experience_years": 2,
            "required_education": "bachelor",
        }

    def test_searches_title_and_description_case_insensitively(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        publish("Python Developer", days=3)
        publish(
            "Data Engineer",
            days=2,
            description="Build pipelines in PYTHON and SQL for the hiring team.",
        )
        publish("Product Designer", days=1)

        response = client.get(BOARD_URL, headers=headers, params={"search": "python"})

        assert _titles(response) == ["Python Developer", "Data Engineer"]

    def test_search_treats_wildcards_literally(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        publish("Growth Lead (100% remote)")
        publish("Sales Lead")

        for term in ["100%", "%", "_"]:
            response = client.get(BOARD_URL, headers=headers, params={"search": term})
            expected = ["Growth Lead (100% remote)"] if term != "_" else []
            assert _titles(response) == expected, term

    def test_blank_search_returns_everything(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        publish("Frontend Engineer")

        response = client.get(BOARD_URL, headers=headers, params={"search": "   "})

        assert _titles(response) == ["Frontend Engineer"]

    def test_filters_by_employment_and_workplace_type(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        publish(
            "Remote Contract",
            employment_type=EmploymentType.CONTRACT,
            workplace_type=WorkplaceType.REMOTE,
        )
        publish(
            "Onsite Contract",
            employment_type=EmploymentType.CONTRACT,
            workplace_type=WorkplaceType.ON_SITE,
        )
        publish(
            "Remote Full-time",
            employment_type=EmploymentType.FULL_TIME,
            workplace_type=WorkplaceType.REMOTE,
        )

        response = client.get(
            BOARD_URL,
            headers=headers,
            params={"employment_type": "contract", "workplace_type": "remote"},
        )

        assert _titles(response) == ["Remote Contract"]

    def test_sorts_newest_first_by_default_or_by_title(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        publish("beta", days=1)
        publish("Alpha", days=0)
        publish("Gamma", days=2)

        newest = client.get(BOARD_URL, headers=headers)
        by_title = client.get(BOARD_URL, headers=headers, params={"sort": "title"})

        assert _titles(newest) == ["Gamma", "beta", "Alpha"]
        assert _titles(by_title) == ["Alpha", "beta", "Gamma"]

    def test_paginates_without_repeating_rows_that_share_a_date(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        for index in range(5):
            publish(f"Role {index}", days=0)

        pages = [
            client.get(
                BOARD_URL, headers=headers, params={"page": page, "page_size": 2}
            ).json()
            for page in (1, 2, 3)
        ]

        titles = [job["title"] for page in pages for job in page["items"]]
        assert sorted(titles) == [f"Role {index}" for index in range(5)]
        assert [page["total"] for page in pages] == [5, 5, 5]
        assert pages[2] | {"items": None} == {
            "items": None,
            "total": 5,
            "page": 3,
            "page_size": 2,
        }

    @pytest.mark.parametrize(
        "params",
        [
            {"employment_type": "freelance"},
            {"workplace_type": "moon"},
            {"sort": "-created_at"},
            {"search": "x" * 101},
            {"page": 0},
            {"page_size": 101},
        ],
    )
    def test_rejects_invalid_query_parameters(
        self, client: TestClient, headers: dict[str, str], params: dict[str, object]
    ) -> None:
        response = client.get(BOARD_URL, headers=headers, params=params)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"


class TestGetJob:
    def test_returns_a_published_job(
        self, client: TestClient, headers: dict[str, str], publish
    ) -> None:
        job = publish("Frontend Engineer")

        response = client.get(f"{BOARD_URL}/{job.id}", headers=headers)

        assert response.status_code == 200
        assert response.json()["title"] == "Frontend Engineer"
        assert "status" not in response.json()

    @pytest.mark.parametrize("status", [JobStatus.DRAFT, JobStatus.CLOSED])
    def test_unpublished_jobs_look_like_unknown_ids(
        self,
        client: TestClient,
        headers: dict[str, str],
        job_factory: JobFactory,
        recruiter: User,
        status: JobStatus,
    ) -> None:
        hidden = job_factory(recruiter, status=status)

        hidden_response = client.get(f"{BOARD_URL}/{hidden.id}", headers=headers)
        unknown_response = client.get(f"{BOARD_URL}/{uuid.uuid4()}", headers=headers)

        assert hidden_response.status_code == unknown_response.status_code == 404
        assert hidden_response.json() == unknown_response.json()
        assert hidden_response.json()["error"]["message"] == "Job not found"

    def test_rejects_a_malformed_id(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = client.get(f"{BOARD_URL}/not-a-uuid", headers=headers)

        assert response.status_code == 422
