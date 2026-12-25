import uuid

import pytest
from fastapi.testclient import TestClient

from app.models.job import JobStatus
from app.models.user import User, UserRole
from tests.conftest import VALID_DESCRIPTION, JobFactory, UserFactory
from tests.helpers import auth_headers

JOBS_URL = "/api/v1/recruiter/jobs"

VALID_JOB = {
    "title": "Frontend Engineer",
    "description": VALID_DESCRIPTION,
    "location": "Skardu",
    "employment_type": "full_time",
    "workplace_type": "hybrid",
    "required_skills": ["React", "TypeScript"],
    "min_experience_years": 2,
}


def _job_url(job_id: object, action: str = "") -> str:
    return f"{JOBS_URL}/{job_id}{f'/{action}' if action else ''}"


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def headers(client: TestClient, recruiter: User) -> dict[str, str]:
    return auth_headers(client, recruiter.email)


class TestAccessControl:
    @pytest.mark.parametrize(
        ("method", "path"),
        [
            ("get", JOBS_URL),
            ("post", JOBS_URL),
            ("get", _job_url(uuid.uuid4())),
            ("put", _job_url(uuid.uuid4())),
            ("post", _job_url(uuid.uuid4(), "publish")),
            ("post", _job_url(uuid.uuid4(), "close")),
        ],
    )
    def test_anonymous_requests_get_401(
        self, client: TestClient, method: str, path: str
    ) -> None:
        response = client.request(method, path, json=VALID_JOB)

        assert response.status_code == 401

    @pytest.mark.parametrize(
        ("method", "path"),
        [("get", JOBS_URL), ("post", JOBS_URL), ("put", _job_url(uuid.uuid4()))],
    )
    def test_candidates_get_403(
        self, client: TestClient, user_factory: UserFactory, method: str, path: str
    ) -> None:
        candidate = user_factory(email="cara@example.com", role=UserRole.CANDIDATE)

        response = client.request(
            method, path, json=VALID_JOB, headers=auth_headers(client, candidate.email)
        )

        assert response.status_code == 403

    def test_other_recruiters_job_is_404_for_every_action(
        self,
        client: TestClient,
        headers: dict[str, str],
        user_factory: UserFactory,
        job_factory: JobFactory,
    ) -> None:
        other = user_factory(email="otto@example.com", role=UserRole.RECRUITER)
        job = job_factory(other, status=JobStatus.PUBLISHED)

        responses = [
            client.get(_job_url(job.id), headers=headers),
            client.put(_job_url(job.id), json=VALID_JOB, headers=headers),
            client.post(_job_url(job.id, "publish"), headers=headers),
            client.post(_job_url(job.id, "close"), headers=headers),
        ]

        assert [response.status_code for response in responses] == [404] * 4
        assert responses[0].json()["error"] == {
            "code": "not_found",
            "message": "Job not found",
        }


class TestCreateAndRead:
    def test_create_returns_201_draft(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = client.post(JOBS_URL, json=VALID_JOB, headers=headers)

        assert response.status_code == 201
        body = response.json()
        assert body["status"] == "draft"
        assert body["title"] == "Frontend Engineer"
        assert body["required_skills"] == ["React", "TypeScript"]
        assert body["published_at"] is None
        assert "recruiter_id" not in body

    def test_created_job_can_be_fetched(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        job_id = client.post(JOBS_URL, json=VALID_JOB, headers=headers).json()["id"]

        response = client.get(_job_url(job_id), headers=headers)

        assert response.status_code == 200
        assert response.json()["id"] == job_id

    @pytest.mark.parametrize(
        "overrides",
        [
            {"title": ""},
            {"description": "short"},
            {"employment_type": "gig"},
            {"min_experience_years": 99},
            {"status": "published"},
        ],
    )
    def test_invalid_body_returns_422(
        self, client: TestClient, headers: dict[str, str], overrides: dict[str, object]
    ) -> None:
        response = client.post(
            JOBS_URL, json={**VALID_JOB, **overrides}, headers=headers
        )

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"

    def test_malformed_job_id_returns_422(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        assert client.get(_job_url("not-a-uuid"), headers=headers).status_code == 422

    def test_unknown_job_returns_404(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        assert client.get(_job_url(uuid.uuid4()), headers=headers).status_code == 404


class TestReplace:
    def test_put_replaces_job(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(recruiter)
        payload = {**VALID_JOB, "title": "Staff Frontend Engineer", "location": None}

        response = client.put(_job_url(job.id), json=payload, headers=headers)

        assert response.status_code == 200
        assert response.json()["title"] == "Staff Frontend Engineer"
        assert response.json()["location"] is None

    def test_put_requires_complete_body(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(recruiter)

        response = client.put(
            _job_url(job.id), json={"title": "Only a title"}, headers=headers
        )

        assert response.status_code == 422


class TestLifecycle:
    def test_publish_close_reopen(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(recruiter)

        published = client.post(_job_url(job.id, "publish"), headers=headers)
        closed = client.post(_job_url(job.id, "close"), headers=headers)
        reopened = client.post(_job_url(job.id, "publish"), headers=headers)

        assert [r.status_code for r in (published, closed, reopened)] == [200, 200, 200]
        assert published.json()["status"] == "published"
        assert closed.json()["status"] == "closed"
        assert reopened.json()["status"] == "published"
        assert reopened.json()["closed_at"] is None

    def test_invalid_transition_returns_409(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(recruiter)

        response = client.post(_job_url(job.id, "close"), headers=headers)

        assert response.status_code == 409
        assert response.json()["error"] == {
            "code": "conflict",
            "message": "A draft job cannot be closed",
        }


class TestList:
    def test_returns_page_envelope(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job_factory(recruiter, title="Only job")

        response = client.get(JOBS_URL, headers=headers)

        assert response.status_code == 200
        body = response.json()
        assert body["total"] == 1
        assert body["page"] == 1
        assert body["page_size"] == 20
        assert [job["title"] for job in body["items"]] == ["Only job"]

    def test_filters_search_sort_and_paging_via_query(
        self,
        client: TestClient,
        headers: dict[str, str],
        recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        for title in ["React Dev", "react lead", "Data Analyst"]:
            job_factory(recruiter, title=title, status=JobStatus.PUBLISHED)
        job_factory(recruiter, title="React Draft")

        response = client.get(
            JOBS_URL,
            params={
                "status": "published",
                "search": "react",
                "sort": "-title",
                "page": 1,
                "page_size": 1,
            },
            headers=headers,
        )

        body = response.json()
        assert body["total"] == 2
        assert [job["title"] for job in body["items"]] == ["react lead"]

    @pytest.mark.parametrize(
        "params",
        [
            {"page": 0},
            {"page_size": 0},
            {"page_size": 101},
            {"status": "archived"},
            {"sort": "salary"},
            {"search": "x" * 101},
        ],
    )
    def test_invalid_query_returns_422(
        self, client: TestClient, headers: dict[str, str], params: dict[str, object]
    ) -> None:
        response = client.get(JOBS_URL, params=params, headers=headers)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"
