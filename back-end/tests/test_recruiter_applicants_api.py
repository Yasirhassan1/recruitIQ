import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.application import Application, ApplicationStatus
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole
from tests.conftest import ApplicationFactory, JobFactory, ResumeFactory, UserFactory
from tests.documents import make_docx
from tests.fakes import FAKE_STORAGE_URL, InMemoryStorage
from tests.helpers import auth_headers

BASE_TIME = datetime(2026, 12, 1, tzinfo=UTC)
S = ApplicationStatus


def applicants_url(job_id: object) -> str:
    return f"/api/v1/recruiter/jobs/{job_id}/applications"


def counts_url(job_id: object) -> str:
    return f"{applicants_url(job_id)}/stage-counts"


def stage_url(application_id: object) -> str:
    return f"/api/v1/recruiter/applications/{application_id}"


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def other_recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="otto@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def headers(client: TestClient, recruiter: User) -> dict[str, str]:
    return auth_headers(client, recruiter.email)


@pytest.fixture
def job(job_factory: JobFactory, recruiter: User) -> Job:
    return job_factory(recruiter, status=JobStatus.PUBLISHED, published_at=BASE_TIME)


@pytest.fixture
def make_candidate(user_factory: UserFactory):
    def create(name: str, email: str) -> User:
        return user_factory(email=email, full_name=name, role=UserRole.CANDIDATE)

    return create


@pytest.fixture
def applicant(
    job: Job, make_candidate, application_factory: ApplicationFactory
) -> Application:
    return application_factory(job, make_candidate("Cara Khan", "cara@example.com"))


def _seed(job: Job, make_candidate, application_factory: ApplicationFactory):
    """Three applicants, applied a day apart, oldest first."""
    rows = [
        ("Zara Ali", "zara@example.com", S.NEW),
        ("adam Shah", "adam@mail.test", S.SHORTLISTED),
        ("Bilal 100%", "bilal@example.com", S.NEW),
    ]
    return [
        application_factory(
            job,
            make_candidate(name, email),
            status=status,
            created_at=BASE_TIME + timedelta(days=i),
        )
        for i, (name, email, status) in enumerate(rows)
    ]


def _names(response) -> list[str]:
    return [item["candidate"]["full_name"] for item in response.json()["items"]]


class TestAccessControl:
    @pytest.mark.parametrize(
        ("method", "url"),
        [
            ("get", applicants_url(uuid.uuid4())),
            ("get", counts_url(uuid.uuid4())),
            ("patch", stage_url(uuid.uuid4())),
        ],
    )
    def test_anonymous_requests_get_401(
        self, client: TestClient, method: str, url: str
    ) -> None:
        response = client.request(method, url, json={"status": "shortlisted"})

        assert response.status_code == 401

    def test_candidates_get_403(
        self, client: TestClient, applicant: Application, job: Job
    ) -> None:
        headers = auth_headers(client, "cara@example.com")

        assert client.get(applicants_url(job.id), headers=headers).status_code == 403
        assert client.get(counts_url(job.id), headers=headers).status_code == 403
        response = client.patch(
            stage_url(applicant.id), json={"status": "shortlisted"}, headers=headers
        )
        assert response.status_code == 403

    @pytest.mark.parametrize("url_for", [applicants_url, counts_url])
    def test_another_recruiters_job_looks_missing(
        self,
        client: TestClient,
        job: Job,
        applicant: Application,
        other_recruiter: User,
        url_for,
    ) -> None:
        headers = auth_headers(client, other_recruiter.email)

        hidden = client.get(url_for(job.id), headers=headers)
        unknown = client.get(url_for(uuid.uuid4()), headers=headers)

        assert hidden.status_code == unknown.status_code == 404
        assert hidden.json() == unknown.json()
        assert hidden.json()["error"]["message"] == "Job not found"

    def test_another_recruiters_applicant_cannot_be_moved(
        self,
        client: TestClient,
        applicant: Application,
        other_recruiter: User,
        db_session: Session,
    ) -> None:
        headers = auth_headers(client, other_recruiter.email)

        response = client.patch(
            stage_url(applicant.id), json={"status": "rejected"}, headers=headers
        )

        assert response.status_code == 404
        assert response.json()["error"] == {
            "code": "not_found",
            "message": "Application not found",
        }
        db_session.refresh(applicant)
        assert applicant.status is S.NEW

    def test_unknown_application_is_404(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = client.patch(
            stage_url(uuid.uuid4()), json={"status": "rejected"}, headers=headers
        )

        assert response.status_code == 404


class TestListApplicants:
    def test_returns_applicant_details_newest_first(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        zara, *_ = _seed(job, make_candidate, application_factory)

        response = client.get(applicants_url(job.id), headers=headers)

        assert response.status_code == 200
        body = response.json()
        assert body["total"] == 3
        assert _names(response) == ["Bilal 100%", "adam Shah", "Zara Ali"]
        last = body["items"][-1]
        assert last["id"] == str(zara.id)
        assert last["status"] == "new"
        assert last["candidate"] == {
            "id": str(zara.candidate_id),
            "full_name": "Zara Ali",
            "email": "zara@example.com",
        }
        assert last["next_statuses"] == ["shortlisted", "rejected"]
        assert (
            datetime.fromisoformat(last["applied_at"]).replace(tzinfo=UTC) == BASE_TIME
        )
        assert "password_hash" not in str(body)

    def test_only_lists_this_jobs_applicants(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        recruiter: User,
        applicant: Application,
        job_factory: JobFactory,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        other_job = job_factory(recruiter, title="Backend", status=JobStatus.PUBLISHED)
        application_factory(other_job, make_candidate("Dan", "dan@example.com"))

        response = client.get(applicants_url(job.id), headers=headers)

        assert _names(response) == ["Cara Khan"]

    def test_works_for_closed_jobs(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        applicant: Application,
        db_session: Session,
    ) -> None:
        job.status = JobStatus.CLOSED
        db_session.commit()

        assert client.get(applicants_url(job.id), headers=headers).json()["total"] == 1

    def test_empty_job(
        self, client: TestClient, headers: dict[str, str], job: Job
    ) -> None:
        body = client.get(applicants_url(job.id), headers=headers).json()

        assert body["items"] == []
        assert body["total"] == 0

    def test_filters_by_status(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            applicants_url(job.id), params={"status": "shortlisted"}, headers=headers
        )

        assert _names(response) == ["adam Shah"]
        assert response.json()["total"] == 1

    @pytest.mark.parametrize(
        ("search", "expected"),
        [
            ("ZARA", ["Zara Ali"]),
            ("mail.test", ["adam Shah"]),
            ("  example.com  ", ["Bilal 100%", "Zara Ali"]),
            ("100%", ["Bilal 100%"]),
            ("%", ["Bilal 100%"]),
            ("_", []),
            ("   ", ["Bilal 100%", "adam Shah", "Zara Ali"]),
            ("nobody", []),
        ],
    )
    def test_searches_name_and_email_literally(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
        search: str,
        expected: list[str],
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            applicants_url(job.id), params={"search": search}, headers=headers
        )

        assert response.status_code == 200
        assert _names(response) == expected
        assert response.json()["total"] == len(expected)

    def test_search_and_status_combine(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            applicants_url(job.id),
            params={"search": "example.com", "status": "new"},
            headers=headers,
        )

        assert _names(response) == ["Bilal 100%", "Zara Ali"]

    @pytest.mark.parametrize(
        ("sort", "expected"),
        [
            ("-applied_at", ["Bilal 100%", "adam Shah", "Zara Ali"]),
            ("applied_at", ["Zara Ali", "adam Shah", "Bilal 100%"]),
            ("name", ["adam Shah", "Bilal 100%", "Zara Ali"]),
        ],
    )
    def test_sorts(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
        sort: str,
        expected: list[str],
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            applicants_url(job.id), params={"sort": sort}, headers=headers
        )

        assert _names(response) == expected

    def test_paginates(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            applicants_url(job.id),
            params={"page": 2, "page_size": 2},
            headers=headers,
        )

        body = response.json()
        assert _names(response) == ["Zara Ali"]
        assert (body["total"], body["page"], body["page_size"]) == (3, 2, 2)

    @pytest.mark.parametrize(
        "params",
        [
            {"status": "interviewing"},
            {"sort": "email"},
            {"search": "x" * 101},
            {"page": 0},
        ],
    )
    def test_rejects_invalid_query(
        self, client: TestClient, headers: dict[str, str], job: Job, params
    ) -> None:
        response = client.get(applicants_url(job.id), params=params, headers=headers)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"

    def test_rejects_a_malformed_job_id(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        assert client.get(applicants_url("nope"), headers=headers).status_code == 422


class TestStageCounts:
    def test_counts_every_stage(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        _seed(job, make_candidate, application_factory)
        application_factory(
            job, make_candidate("Hana", "hana@example.com"), status=S.HIRED
        )

        response = client.get(counts_url(job.id), headers=headers)

        assert response.status_code == 200
        assert response.json() == {
            "new": 2,
            "ai_screened": 0,
            "shortlisted": 1,
            "rejected": 0,
            "hired": 1,
            "total": 4,
        }

    def test_respects_search(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        _seed(job, make_candidate, application_factory)

        response = client.get(
            counts_url(job.id), params={"search": "mail.test"}, headers=headers
        )

        assert response.json()["shortlisted"] == 1
        assert response.json()["new"] == 0
        assert response.json()["total"] == 1

    def test_empty_job_counts_zero(
        self, client: TestClient, headers: dict[str, str], job: Job
    ) -> None:
        assert client.get(counts_url(job.id), headers=headers).json()["total"] == 0

    def test_ignores_other_jobs(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        recruiter: User,
        job_factory: JobFactory,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        other_job = job_factory(recruiter, status=JobStatus.PUBLISHED)
        application_factory(other_job, make_candidate("Dan", "dan@example.com"))

        assert client.get(counts_url(job.id), headers=headers).json()["total"] == 0


ALLOWED = [
    (S.NEW, S.SHORTLISTED),
    (S.NEW, S.REJECTED),
    (S.AI_SCREENED, S.SHORTLISTED),
    (S.AI_SCREENED, S.REJECTED),
    (S.SHORTLISTED, S.HIRED),
    (S.SHORTLISTED, S.REJECTED),
    (S.REJECTED, S.SHORTLISTED),
]
MANUAL_TARGETS = [S.SHORTLISTED, S.REJECTED, S.HIRED]
DISALLOWED = [
    (source, target)
    for source in S
    for target in MANUAL_TARGETS
    if (source, target) not in ALLOWED
]


class TestMoveApplicant:
    @pytest.mark.parametrize(("source", "target"), ALLOWED)
    def test_allowed_moves(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
        db_session: Session,
        source: ApplicationStatus,
        target: ApplicationStatus,
    ) -> None:
        application = application_factory(
            job, make_candidate("Cara", "cara@example.com"), status=source
        )

        response = client.patch(
            stage_url(application.id), json={"status": target.value}, headers=headers
        )

        assert response.status_code == 200, response.text
        body = response.json()
        assert body["status"] == target.value
        assert body["candidate"]["email"] == "cara@example.com"
        db_session.refresh(application)
        assert application.status is target

    @pytest.mark.parametrize(("source", "target"), DISALLOWED)
    def test_disallowed_moves_conflict(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
        db_session: Session,
        source: ApplicationStatus,
        target: ApplicationStatus,
    ) -> None:
        application = application_factory(
            job, make_candidate("Cara", "cara@example.com"), status=source
        )

        response = client.patch(
            stage_url(application.id), json={"status": target.value}, headers=headers
        )

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "conflict"
        db_session.refresh(application)
        assert application.status is source

    def test_conflict_message_names_both_stages(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        application_factory: ApplicationFactory,
    ) -> None:
        application = application_factory(
            job, make_candidate("Cara", "cara@example.com"), status=S.HIRED
        )

        response = client.patch(
            stage_url(application.id), json={"status": "rejected"}, headers=headers
        )

        assert response.json()["error"]["message"] == (
            "A hired application cannot be moved to rejected"
        )

    @pytest.mark.parametrize(
        "payload",
        [
            {"status": "new"},
            {"status": "ai_screened"},
            {"status": "interviewing"},
            {},
            {"status": "shortlisted", "note": "x"},
        ],
    )
    def test_rejects_invalid_payloads(
        self,
        client: TestClient,
        headers: dict[str, str],
        applicant: Application,
        db_session: Session,
        payload,
    ) -> None:
        response = client.patch(stage_url(applicant.id), json=payload, headers=headers)

        assert response.status_code == 422
        db_session.refresh(applicant)
        assert applicant.status is S.NEW

    def test_next_statuses_follow_the_new_stage(
        self,
        client: TestClient,
        headers: dict[str, str],
        applicant: Application,
    ) -> None:
        response = client.patch(
            stage_url(applicant.id), json={"status": "shortlisted"}, headers=headers
        )

        assert response.json()["next_statuses"] == ["hired", "rejected"]

    def test_hired_is_final(
        self,
        client: TestClient,
        headers: dict[str, str],
        applicant: Application,
    ) -> None:
        for status in ("shortlisted", "hired"):
            response = client.patch(
                stage_url(applicant.id), json={"status": status}, headers=headers
            )
            assert response.status_code == 200

        assert response.json()["next_statuses"] == []

    def test_moves_are_allowed_on_closed_jobs(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        applicant: Application,
        db_session: Session,
    ) -> None:
        job.status = JobStatus.CLOSED
        db_session.commit()

        response = client.patch(
            stage_url(applicant.id), json={"status": "rejected"}, headers=headers
        )

        assert response.status_code == 200

    def test_candidate_sees_the_new_stage(
        self,
        client: TestClient,
        headers: dict[str, str],
        applicant: Application,
    ) -> None:
        client.patch(
            stage_url(applicant.id), json={"status": "shortlisted"}, headers=headers
        )

        mine = client.get(
            "/api/v1/applications",
            headers=auth_headers(client, "cara@example.com"),
        )

        assert mine.json()["items"][0]["status"] == "shortlisted"


def resume_url(application_id: object) -> str:
    return f"{stage_url(application_id)}/resume/download-url"


class TestApplicantResume:
    def test_lists_the_resume_each_applicant_sent(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        resume = resume_factory(cara, file_name="cara.pdf")
        application_factory(job, cara, resume_id=resume.id)

        item = client.get(applicants_url(job.id), headers=headers).json()["items"][0]

        assert item["resume"]["id"] == str(resume.id)
        assert item["resume"]["file_name"] == "cara.pdf"
        assert "extracted_text" not in item["resume"]

    def test_gives_a_short_lived_link_to_the_applicants_resume(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        resume = resume_factory(cara, file_name="Cara CV.docx", content=make_docx())
        application = application_factory(job, cara, resume_id=resume.id)

        response = client.get(resume_url(application.id), headers=headers)

        assert response.status_code == 200
        assert response.json() == {
            "url": (
                f"{FAKE_STORAGE_URL}/{resume.storage_path}"
                "?expires_in=60&download=Cara%20CV.docx"
            ),
            "expires_in": 60,
        }
        assert response.headers["cache-control"] == "private, no-store"

    def test_works_after_the_job_closes(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
        db_session: Session,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        application = application_factory(job, cara, resume_id=resume_factory(cara).id)
        job.status = JobStatus.CLOSED
        db_session.commit()

        assert client.get(resume_url(application.id), headers=headers).is_success

    def test_an_application_without_a_resume_is_404(
        self, client: TestClient, headers: dict[str, str], applicant: Application
    ) -> None:
        response = client.get(resume_url(applicant.id), headers=headers)

        assert response.status_code == 404
        assert response.json()["error"]["message"] == "This applicant has no resume"

    def test_another_recruiters_applicant_looks_missing(
        self,
        client: TestClient,
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
        other_recruiter: User,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        application = application_factory(job, cara, resume_id=resume_factory(cara).id)

        response = client.get(
            resume_url(application.id),
            headers=auth_headers(client, other_recruiter.email),
        )

        assert response.status_code == 404
        assert response.json()["error"]["message"] == "Application not found"

    def test_candidates_cannot_use_the_recruiter_download(
        self,
        client: TestClient,
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        application = application_factory(job, cara, resume_id=resume_factory(cara).id)

        response = client.get(
            resume_url(application.id),
            headers=auth_headers(client, "cara@example.com"),
        )

        assert response.status_code == 403

    def test_storage_outage_is_a_503(
        self,
        client: TestClient,
        headers: dict[str, str],
        job: Job,
        make_candidate,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
        storage: InMemoryStorage,
    ) -> None:
        cara = make_candidate("Cara", "cara@example.com")
        application = application_factory(job, cara, resume_id=resume_factory(cara).id)
        storage.fail_download_url = True

        response = client.get(resume_url(application.id), headers=headers)

        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"
