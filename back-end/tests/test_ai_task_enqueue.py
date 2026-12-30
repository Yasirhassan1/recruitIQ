"""Requests that change what AI screening reads queue the matching work."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.models.application import Application
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole
from tests.conftest import (
    VALID_DESCRIPTION,
    ApplicationFactory,
    JobFactory,
    ResumeFactory,
    UserFactory,
)
from tests.documents import make_pdf
from tests.fakes import InMemoryStorage
from tests.helpers import auth_headers

JOB_BODY = {
    "title": "Frontend Engineer",
    "description": VALID_DESCRIPTION,
    "employment_type": "full_time",
    "workplace_type": "remote",
    "required_skills": ["React", "TypeScript"],
    "min_experience_years": None,
    "required_education": None,
}


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", role=UserRole.CANDIDATE)


@pytest.fixture
def job(job_factory: JobFactory, recruiter: User) -> Job:
    return job_factory(recruiter, status=JobStatus.PUBLISHED, **_model_fields())


def _model_fields() -> dict[str, object]:
    return {
        key: value
        for key, value in JOB_BODY.items()
        if key not in {"title", "employment_type", "workplace_type"}
    }


def _tasks(db_session: Session) -> list[tuple[AiTaskKind, object]]:
    db_session.expire_all()
    rows = db_session.scalars(
        select(AiTask).where(AiTask.status == AiTaskStatus.PENDING)
    )
    return sorted(((t.kind, t.target_id) for t in rows), key=str)


class TestResumeUpload:
    def test_queues_parsing(
        self, client: TestClient, candidate: User, db_session: Session
    ) -> None:
        response = client.post(
            "/api/v1/resumes",
            files={"file": ("cv.pdf", make_pdf(), "application/pdf")},
            headers=auth_headers(client, candidate.email),
        )

        assert response.status_code == 201, response.text
        resume_id = response.json()["id"]
        assert [(kind, str(target)) for kind, target in _tasks(db_session)] == [
            (AiTaskKind.PARSE_RESUME, resume_id)
        ]

    def test_a_failed_upload_queues_nothing(
        self,
        client: TestClient,
        candidate: User,
        db_session: Session,
        storage: InMemoryStorage,
    ) -> None:
        storage.fail_upload = True

        response = client.post(
            "/api/v1/resumes",
            files={"file": ("cv.pdf", make_pdf(), "application/pdf")},
            headers=auth_headers(client, candidate.email),
        )

        assert response.status_code == 503
        assert _tasks(db_session) == []


class TestApply:
    def test_queues_scoring(
        self,
        client: TestClient,
        candidate: User,
        job: Job,
        resume_factory: ResumeFactory,
        db_session: Session,
    ) -> None:
        resume = resume_factory(candidate)

        response = client.post(
            "/api/v1/applications",
            json={"job_id": str(job.id), "resume_id": str(resume.id)},
            headers=auth_headers(client, candidate.email),
        )

        assert response.status_code == 201, response.text
        application_id = response.json()["id"]
        assert [(kind, str(target)) for kind, target in _tasks(db_session)] == [
            (AiTaskKind.SCORE_APPLICATION, application_id)
        ]

    def test_a_rejected_application_queues_nothing(
        self,
        client: TestClient,
        candidate: User,
        recruiter: User,
        job_factory: JobFactory,
        resume_factory: ResumeFactory,
        db_session: Session,
    ) -> None:
        draft = job_factory(recruiter)
        resume = resume_factory(candidate)

        response = client.post(
            "/api/v1/applications",
            json={"job_id": str(draft.id), "resume_id": str(resume.id)},
            headers=auth_headers(client, candidate.email),
        )

        assert response.status_code == 404
        assert _tasks(db_session) == []


class TestJobEdit:
    @pytest.fixture
    def applications(
        self,
        job: Job,
        user_factory: UserFactory,
        application_factory: ApplicationFactory,
    ) -> list[Application]:
        return [
            application_factory(job, user_factory(email=f"c{i}@example.com"))
            for i in range(2)
        ]

    def _put(self, client: TestClient, recruiter: User, job: Job, **changes: object):
        response = client.put(
            f"/api/v1/recruiter/jobs/{job.id}",
            json={**JOB_BODY, **changes},
            headers=auth_headers(client, recruiter.email),
        )
        assert response.status_code == 200, response.text
        return response

    @pytest.mark.parametrize(
        "changes",
        [
            {"title": "Senior Frontend Engineer"},
            {"description": VALID_DESCRIPTION + " Remote friendly."},
            {"required_skills": ["React", "TypeScript", "GraphQL"]},
            {"min_experience_years": 3},
            {"required_education": "bachelor"},
        ],
    )
    def test_changing_what_scoring_reads_rescores_every_application(
        self,
        client: TestClient,
        recruiter: User,
        job: Job,
        applications: list[Application],
        db_session: Session,
        changes: dict[str, object],
    ) -> None:
        self._put(client, recruiter, job, **changes)

        assert _tasks(db_session) == sorted(
            ((AiTaskKind.SCORE_APPLICATION, a.id) for a in applications), key=str
        )

    @pytest.mark.parametrize(
        "changes",
        [{}, {"location": "Skardu"}, {"workplace_type": "hybrid"}],
    )
    def test_other_edits_do_not(
        self,
        client: TestClient,
        recruiter: User,
        job: Job,
        applications: list[Application],
        db_session: Session,
        changes: dict[str, object],
    ) -> None:
        self._put(client, recruiter, job, **changes)

        assert _tasks(db_session) == []

    def test_repeated_edits_queue_each_application_once(
        self,
        client: TestClient,
        recruiter: User,
        job: Job,
        applications: list[Application],
        db_session: Session,
    ) -> None:
        self._put(client, recruiter, job, min_experience_years=3)
        self._put(client, recruiter, job, min_experience_years=4)

        assert len(_tasks(db_session)) == len(applications)

    def test_required_education_is_saved_and_returned(
        self, client: TestClient, recruiter: User, job: Job
    ) -> None:
        response = self._put(client, recruiter, job, required_education="master")

        assert response.json()["required_education"] == "master"

    def test_unknown_education_level_is_rejected(
        self, client: TestClient, recruiter: User, job: Job
    ) -> None:
        response = client.put(
            f"/api/v1/recruiter/jobs/{job.id}",
            json={**JOB_BODY, "required_education": "phd"},
            headers=auth_headers(client, recruiter.email),
        )

        assert response.status_code == 422
