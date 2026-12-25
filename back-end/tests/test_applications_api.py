import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.application import Application, ApplicationStatus
from app.models.job import Job, JobStatus
from app.models.resume import Resume
from app.models.user import User, UserRole
from app.repositories.application_repository import ApplicationRepository
from tests.conftest import ApplicationFactory, JobFactory, ResumeFactory, UserFactory
from tests.helpers import auth_headers

APPLICATIONS_URL = "/api/v1/applications"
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
def open_job(job_factory: JobFactory, recruiter: User) -> Job:
    return job_factory(
        recruiter,
        title="Frontend Engineer",
        status=JobStatus.PUBLISHED,
        published_at=BASE_TIME,
        location="Skardu",
    )


@pytest.fixture
def resume(resume_factory: ResumeFactory, candidate: User) -> Resume:
    return resume_factory(candidate)


Payload = Callable[[uuid.UUID], dict[str, str]]


@pytest.fixture
def payload_for(resume: Resume) -> Payload:
    """An apply body for a job, with the candidate's resume."""
    return lambda job_id: {"job_id": str(job_id), "resume_id": str(resume.id)}


def _count_applications(db_session: Session) -> int:
    return db_session.scalar(select(func.count()).select_from(Application)) or 0


class TestAccessControl:
    @pytest.mark.parametrize("method", ["get", "post"])
    def test_anonymous_requests_get_401(self, client: TestClient, method: str) -> None:
        response = client.request(
            method, APPLICATIONS_URL, json={"job_id": str(uuid.uuid4())}
        )

        assert response.status_code == 401

    @pytest.mark.parametrize("method", ["get", "post"])
    def test_recruiters_get_403(
        self, client: TestClient, recruiter: User, open_job: Job, method: str
    ) -> None:
        response = client.request(
            method,
            APPLICATIONS_URL,
            json={"job_id": str(open_job.id)},
            headers=auth_headers(client, recruiter.email),
        )

        assert response.status_code == 403


class TestApply:
    def test_applies_to_a_published_job(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        candidate: User,
        resume: Resume,
        db_session: Session,
    ) -> None:
        response = client.post(
            APPLICATIONS_URL,
            json={"job_id": str(open_job.id), "resume_id": str(resume.id)},
            headers=headers,
        )

        assert response.status_code == 201, response.text
        body = response.json()
        assert body["status"] == "new"
        assert {"id", "applied_at", "updated_at"} <= body.keys()
        # Only what a candidate needs about the job; no draft/closed bookkeeping.
        assert body["job"] == {
            "id": str(open_job.id),
            "title": "Frontend Engineer",
            "location": "Skardu",
            "employment_type": "full_time",
            "workplace_type": "remote",
            "is_open": True,
        }
        saved = db_session.get(Application, uuid.UUID(body["id"]))
        assert saved is not None
        assert (saved.job_id, saved.candidate_id) == (open_job.id, candidate.id)
        assert saved.resume_id == resume.id
        assert body["resume"]["id"] == str(resume.id)
        assert body["resume"]["file_name"] == "cara-khan-resume.pdf"
        assert "extracted_text" not in body["resume"]
        assert saved.status is ApplicationStatus.NEW

    @pytest.mark.parametrize("status", [JobStatus.DRAFT, JobStatus.CLOSED])
    def test_unpublished_jobs_cannot_be_applied_to(
        self,
        client: TestClient,
        headers: dict[str, str],
        job_factory: JobFactory,
        recruiter: User,
        db_session: Session,
        payload_for: Payload,
        status: JobStatus,
    ) -> None:
        hidden = job_factory(recruiter, status=status)

        hidden_response = client.post(
            APPLICATIONS_URL, json=payload_for(hidden.id), headers=headers
        )
        unknown_response = client.post(
            APPLICATIONS_URL, json=payload_for(uuid.uuid4()), headers=headers
        )

        assert hidden_response.status_code == unknown_response.status_code == 404
        assert hidden_response.json() == unknown_response.json()
        assert _count_applications(db_session) == 0

    def test_cannot_apply_twice(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        db_session: Session,
        payload_for: Payload,
    ) -> None:
        payload = payload_for(open_job.id)
        assert client.post(APPLICATIONS_URL, json=payload, headers=headers).is_success

        response = client.post(APPLICATIONS_URL, json=payload, headers=headers)

        assert response.status_code == 409
        assert response.json()["error"] == {
            "code": "conflict",
            "message": "You have already applied to this job",
        }
        assert _count_applications(db_session) == 1

    def test_a_double_submit_race_is_settled_by_the_unique_constraint(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        db_session: Session,
        monkeypatch: pytest.MonkeyPatch,
        payload_for: Payload,
    ) -> None:
        # Both requests pass the "already applied?" check, as concurrent ones can.
        monkeypatch.setattr(ApplicationRepository, "exists", lambda *_: False)
        payload = payload_for(open_job.id)
        assert client.post(APPLICATIONS_URL, json=payload, headers=headers).is_success

        response = client.post(APPLICATIONS_URL, json=payload, headers=headers)

        assert response.status_code == 409
        assert response.json()["error"]["message"] == (
            "You have already applied to this job"
        )
        assert _count_applications(db_session) == 1
        # The rolled-back session still serves requests.
        assert client.get(APPLICATIONS_URL, headers=headers).json()["total"] == 1

    def test_other_candidates_can_apply_to_the_same_job(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
        db_session: Session,
        payload_for: Payload,
    ) -> None:
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        other_resume = resume_factory(other)

        first = client.post(
            APPLICATIONS_URL, json=payload_for(open_job.id), headers=headers
        )
        second = client.post(
            APPLICATIONS_URL,
            json={"job_id": str(open_job.id), "resume_id": str(other_resume.id)},
            headers=auth_headers(client, other.email),
        )

        assert (first.status_code, second.status_code) == (201, 201)
        assert _count_applications(db_session) == 2

    @pytest.mark.parametrize(
        "payload",
        [
            {},
            {"job_id": str(uuid.uuid4())},
            {"job_id": "not-a-uuid", "resume_id": str(uuid.uuid4())},
            {"job_id": str(uuid.uuid4()), "resume_id": "nope"},
            {
                "job_id": str(uuid.uuid4()),
                "resume_id": str(uuid.uuid4()),
                "status": "hired",
            },
        ],
        ids=["missing", "no-resume", "malformed-job", "malformed-resume", "extra"],
    )
    def test_rejects_invalid_bodies(
        self, client: TestClient, headers: dict[str, str], payload: dict[str, str]
    ) -> None:
        response = client.post(APPLICATIONS_URL, json=payload, headers=headers)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"


class TestResumeOnApply:
    def test_another_candidates_resume_looks_missing(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
        db_session: Session,
    ) -> None:
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        foreign = resume_factory(other)

        for resume_id in (foreign.id, uuid.uuid4()):
            response = client.post(
                APPLICATIONS_URL,
                json={"job_id": str(open_job.id), "resume_id": str(resume_id)},
                headers=headers,
            )
            assert response.status_code == 404
            assert response.json()["error"] == {
                "code": "resume_not_found",
                "message": "Resume not found",
            }
        assert _count_applications(db_session) == 0

    def test_the_closed_job_check_comes_first(
        self,
        client: TestClient,
        headers: dict[str, str],
        job_factory: JobFactory,
        recruiter: User,
    ) -> None:
        closed = job_factory(recruiter, status=JobStatus.CLOSED)

        response = client.post(
            APPLICATIONS_URL,
            json={"job_id": str(closed.id), "resume_id": str(uuid.uuid4())},
            headers=headers,
        )

        assert response.json()["error"] == {
            "code": "not_found",
            "message": "Job not found",
        }

    def test_listed_applications_include_the_resume(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        payload_for: Payload,
        resume: Resume,
    ) -> None:
        client.post(APPLICATIONS_URL, json=payload_for(open_job.id), headers=headers)

        item = client.get(APPLICATIONS_URL, headers=headers).json()["items"][0]

        assert item["resume"] == {
            "id": str(resume.id),
            "file_name": "cara-khan-resume.pdf",
            "file_format": "pdf",
            "size_bytes": resume.size_bytes,
            "uploaded_at": item["resume"]["uploaded_at"],
        }

    def test_older_applications_without_a_resume_still_list(
        self,
        client: TestClient,
        headers: dict[str, str],
        open_job: Job,
        candidate: User,
        application_factory: ApplicationFactory,
    ) -> None:
        application_factory(open_job, candidate)

        item = client.get(APPLICATIONS_URL, headers=headers).json()["items"][0]

        assert item["resume"] is None


class TestListMine:
    def test_lists_only_the_candidates_own_applications_newest_first(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        recruiter: User,
        job_factory: JobFactory,
        application_factory: ApplicationFactory,
        user_factory: UserFactory,
    ) -> None:
        older = job_factory(recruiter, title="Older", status=JobStatus.PUBLISHED)
        newer = job_factory(recruiter, title="Newer", status=JobStatus.PUBLISHED)
        application_factory(older, candidate, created_at=BASE_TIME)
        application_factory(
            newer,
            candidate,
            status=ApplicationStatus.SHORTLISTED,
            created_at=BASE_TIME + timedelta(days=1),
        )
        someone_else = user_factory(email="omar@example.com")
        application_factory(older, someone_else)

        body = client.get(APPLICATIONS_URL, headers=headers).json()

        assert [item["job"]["title"] for item in body["items"]] == ["Newer", "Older"]
        assert [item["status"] for item in body["items"]] == ["shortlisted", "new"]
        assert body["total"] == 2

    def test_keeps_applications_to_jobs_that_closed(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        recruiter: User,
        job_factory: JobFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        closed = job_factory(recruiter, title="Filled Role", status=JobStatus.CLOSED)
        application_factory(closed, candidate, status=ApplicationStatus.REJECTED)

        item = client.get(APPLICATIONS_URL, headers=headers).json()["items"][0]

        assert item["job"]["title"] == "Filled Role"
        assert item["job"]["is_open"] is False
        assert item["status"] == "rejected"
        assert "status" not in item["job"]

    def test_filters_by_job(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        open_job: Job,
        recruiter: User,
        job_factory: JobFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        other_job = job_factory(recruiter, title="Other", status=JobStatus.PUBLISHED)
        application_factory(open_job, candidate)
        application_factory(other_job, candidate)

        matching = client.get(
            APPLICATIONS_URL, headers=headers, params={"job_id": str(open_job.id)}
        ).json()
        not_applied = client.get(
            APPLICATIONS_URL, headers=headers, params={"job_id": str(uuid.uuid4())}
        ).json()

        assert [item["job"]["id"] for item in matching["items"]] == [str(open_job.id)]
        assert not_applied == {"items": [], "total": 0, "page": 1, "page_size": 20}

    def test_paginates(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        recruiter: User,
        job_factory: JobFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        for index in range(3):
            job = job_factory(recruiter, title=f"Role {index}")
            application_factory(
                job, candidate, created_at=BASE_TIME + timedelta(days=index)
            )

        body = client.get(
            APPLICATIONS_URL, headers=headers, params={"page": 2, "page_size": 2}
        ).json()

        assert [item["job"]["title"] for item in body["items"]] == ["Role 0"]
        assert (body["total"], body["page"], body["page_size"]) == (3, 2, 2)

    def test_rejects_a_malformed_job_filter(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = client.get(
            APPLICATIONS_URL, headers=headers, params={"job_id": "nope"}
        )

        assert response.status_code == 422
