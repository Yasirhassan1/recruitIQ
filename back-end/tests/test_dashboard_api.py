from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.ai_task import AiTaskKind, AiTaskStatus
from app.models.application import Application, ApplicationStatus
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole
from app.services.dashboard_service import DASHBOARD_LIST_SIZE
from app.services.resume_service import MAX_RESUMES_PER_CANDIDATE
from tests.conftest import ApplicationFactory, JobFactory, ResumeFactory, UserFactory
from tests.helpers import auth_headers
from tests.test_screening_api import add_score, add_task

RECRUITER_URL = "/api/v1/recruiter/dashboard"
CANDIDATE_URL = "/api/v1/candidate/dashboard"

START = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)

EMPTY_PIPELINE = {
    "new": 0,
    "ai_screened": 0,
    "shortlisted": 0,
    "rejected": 0,
    "hired": 0,
    "total": 0,
}


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def other_recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="omar@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", full_name="Cara Khan")


@pytest.fixture
def job(job_factory: JobFactory, recruiter: User) -> Job:
    return job_factory(recruiter, status=JobStatus.PUBLISHED)


@pytest.fixture
def make_candidate(user_factory: UserFactory):
    counter = iter(range(1000))

    def create(name: str | None = None) -> User:
        number = next(counter)
        return user_factory(
            email=f"person{number}@example.com",
            full_name=name or f"Person {number}",
        )

    return create


def at(minutes: int) -> datetime:
    return START + timedelta(minutes=minutes)


def recruiter_dashboard(client: TestClient) -> dict:
    response = client.get(
        RECRUITER_URL, headers=auth_headers(client, "rita@example.com")
    )
    assert response.status_code == 200, response.text
    return response.json()


def candidate_dashboard(client: TestClient) -> dict:
    response = client.get(
        CANDIDATE_URL, headers=auth_headers(client, "cara@example.com")
    )
    assert response.status_code == 200, response.text
    return response.json()


def names(applicants: list[dict]) -> list[str]:
    return [applicant["candidate"]["full_name"] for applicant in applicants]


# --- Access ---------------------------------------------------------------------


@pytest.mark.parametrize("url", [RECRUITER_URL, CANDIDATE_URL])
def test_dashboards_require_sign_in(client: TestClient, url: str) -> None:
    response = client.get(url)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_candidates_cannot_open_the_recruiter_dashboard(
    client: TestClient, candidate: User
) -> None:
    response = client.get(RECRUITER_URL, headers=auth_headers(client, candidate.email))

    assert response.status_code == 403


def test_recruiters_cannot_open_the_candidate_dashboard(
    client: TestClient, recruiter: User
) -> None:
    response = client.get(CANDIDATE_URL, headers=auth_headers(client, recruiter.email))

    assert response.status_code == 403


# --- Recruiter ------------------------------------------------------------------


def test_new_recruiter_sees_an_empty_dashboard(
    client: TestClient, recruiter: User
) -> None:
    assert recruiter_dashboard(client) == {
        "jobs": {"draft": 0, "published": 0, "closed": 0, "total": 0},
        "pipeline": EMPTY_PIPELINE,
        "top_matches": [],
        "recent_applicants": [],
    }


def test_counts_only_the_recruiters_own_jobs_per_status(
    client: TestClient,
    job_factory: JobFactory,
    recruiter: User,
    other_recruiter: User,
) -> None:
    job_factory(recruiter, status=JobStatus.DRAFT)
    job_factory(recruiter, status=JobStatus.PUBLISHED)
    job_factory(recruiter, status=JobStatus.PUBLISHED)
    job_factory(recruiter, status=JobStatus.CLOSED)
    job_factory(other_recruiter, status=JobStatus.PUBLISHED)

    assert recruiter_dashboard(client)["jobs"] == {
        "draft": 1,
        "published": 2,
        "closed": 1,
        "total": 4,
    }


def test_pipeline_counts_applicants_across_all_own_jobs(
    client: TestClient,
    job_factory: JobFactory,
    application_factory: ApplicationFactory,
    make_candidate,
    recruiter: User,
    other_recruiter: User,
    job: Job,
) -> None:
    closed_job = job_factory(recruiter, status=JobStatus.CLOSED)
    others_job = job_factory(other_recruiter, status=JobStatus.PUBLISHED)
    for stage in (
        ApplicationStatus.NEW,
        ApplicationStatus.AI_SCREENED,
        ApplicationStatus.AI_SCREENED,
        ApplicationStatus.SHORTLISTED,
    ):
        application_factory(job, make_candidate(), status=stage)
    application_factory(closed_job, make_candidate(), status=ApplicationStatus.HIRED)
    application_factory(closed_job, make_candidate(), status=ApplicationStatus.REJECTED)
    application_factory(
        others_job, make_candidate(), status=ApplicationStatus.SHORTLISTED
    )

    assert recruiter_dashboard(client)["pipeline"] == {
        "new": 1,
        "ai_screened": 2,
        "shortlisted": 1,
        "rejected": 1,
        "hired": 1,
        "total": 6,
    }


def test_top_matches_are_the_best_scored_applicants_awaiting_review(
    client: TestClient,
    db_session: Session,
    job_factory: JobFactory,
    application_factory: ApplicationFactory,
    make_candidate,
    recruiter: User,
    other_recruiter: User,
    job: Job,
) -> None:
    def scored(
        target: Job,
        name: str,
        score: int,
        stage: ApplicationStatus = ApplicationStatus.AI_SCREENED,
        minutes: int = 0,
    ) -> Application:
        application = application_factory(
            target, make_candidate(name), status=stage, created_at=at(minutes)
        )
        add_score(db_session, application, overall=score)
        return application

    scored(job, "Fair", 61)
    scored(job, "Best", 93)
    scored(job, "Still new", 70, ApplicationStatus.NEW)
    # Equal scores: the newer application first.
    scored(job, "Tied older", 80, minutes=1)
    scored(job, "Tied newer", 80, minutes=2)
    # Decided already, so not awaiting review.
    scored(job, "Shortlisted", 99, ApplicationStatus.SHORTLISTED)
    scored(job, "Rejected", 98, ApplicationStatus.REJECTED)
    scored(job, "Hired", 97, ApplicationStatus.HIRED)
    # Not on an open job of this recruiter.
    scored(job_factory(recruiter, status=JobStatus.CLOSED), "Closed job", 96)
    scored(job_factory(recruiter, status=JobStatus.DRAFT), "Draft job", 95)
    scored(job_factory(other_recruiter, status=JobStatus.PUBLISHED), "Theirs", 94)
    # Not scored yet.
    application_factory(job, make_candidate("Unscored"))

    top = recruiter_dashboard(client)["top_matches"]

    assert names(top) == ["Best", "Tied newer", "Tied older", "Still new", "Fair"]
    assert [a["match_score"] for a in top] == [93, 80, 80, 70, 61]
    assert {a["screening"] for a in top} == {"complete"}
    assert top[0]["job"] == {"id": str(job.id), "title": job.title}


def test_top_matches_show_at_most_the_list_size(
    client: TestClient,
    db_session: Session,
    application_factory: ApplicationFactory,
    make_candidate,
    recruiter: User,
    job: Job,
) -> None:
    for score in range(DASHBOARD_LIST_SIZE + 2):
        application = application_factory(
            job, make_candidate(f"Score {score}"), status=ApplicationStatus.AI_SCREENED
        )
        add_score(db_session, application, overall=50 + score)

    top = recruiter_dashboard(client)["top_matches"]

    assert len(top) == DASHBOARD_LIST_SIZE
    assert top[0]["match_score"] == 50 + DASHBOARD_LIST_SIZE + 1


def test_recent_applicants_are_the_newest_across_own_jobs(
    client: TestClient,
    db_session: Session,
    job_factory: JobFactory,
    application_factory: ApplicationFactory,
    resume_factory: ResumeFactory,
    make_candidate,
    recruiter: User,
    other_recruiter: User,
    job: Job,
) -> None:
    closed_job = job_factory(recruiter, title="Data Analyst", status=JobStatus.CLOSED)
    for minute in range(DASHBOARD_LIST_SIZE):
        application_factory(
            job, make_candidate(f"Minute {minute}"), created_at=at(minute)
        )
    newest_with_resume = make_candidate("Newest")
    newest = application_factory(
        closed_job,
        newest_with_resume,
        status=ApplicationStatus.HIRED,
        created_at=at(60),
        resume_id=resume_factory(newest_with_resume).id,
    )
    application_factory(
        job_factory(other_recruiter, status=JobStatus.PUBLISHED),
        make_candidate("Theirs"),
        created_at=at(120),
    )
    add_score(db_session, newest, overall=88)

    recent = recruiter_dashboard(client)["recent_applicants"]

    assert names(recent) == ["Newest", "Minute 4", "Minute 3", "Minute 2", "Minute 1"]
    assert recent[0]["job"] == {"id": str(closed_job.id), "title": "Data Analyst"}
    assert recent[0]["status"] == "hired"
    assert recent[0]["match_score"] == 88
    assert recent[0]["next_statuses"] == []


def test_recent_applicants_report_where_screening_stands(
    client: TestClient,
    db_session: Session,
    application_factory: ApplicationFactory,
    resume_factory: ResumeFactory,
    make_candidate,
    recruiter: User,
    job: Job,
) -> None:
    def with_resume(name: str, minutes: int) -> Application:
        person = make_candidate(name)
        return application_factory(
            job,
            person,
            created_at=at(minutes),
            resume_id=resume_factory(person).id,
        )

    with_resume("Waiting", 3)
    failed = with_resume("Failed", 2)
    add_task(db_session, AiTaskKind.SCORE_APPLICATION, failed.id, AiTaskStatus.FAILED)
    application_factory(job, make_candidate("No resume"), created_at=at(1))

    recent = recruiter_dashboard(client)["recent_applicants"]

    assert [(a["candidate"]["full_name"], a["screening"]) for a in recent] == [
        ("Waiting", "in_progress"),
        ("Failed", "failed"),
        ("No resume", "unavailable"),
    ]
    assert {a["match_score"] for a in recent} == {None}


# --- Candidate ------------------------------------------------------------------


def test_new_candidate_sees_an_empty_dashboard(
    client: TestClient, candidate: User
) -> None:
    assert candidate_dashboard(client) == {
        "applications": EMPTY_PIPELINE,
        "recent_applications": [],
        "resumes": {"count": 0, "limit": MAX_RESUMES_PER_CANDIDATE},
    }


def test_candidate_sees_only_their_own_applications_per_stage(
    client: TestClient,
    job_factory: JobFactory,
    application_factory: ApplicationFactory,
    make_candidate,
    recruiter: User,
    candidate: User,
) -> None:
    for stage in (
        ApplicationStatus.NEW,
        ApplicationStatus.AI_SCREENED,
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.SHORTLISTED,
        ApplicationStatus.REJECTED,
    ):
        application_factory(
            job_factory(recruiter, status=JobStatus.PUBLISHED), candidate, status=stage
        )
    application_factory(
        job_factory(recruiter, status=JobStatus.PUBLISHED),
        make_candidate(),
        status=ApplicationStatus.HIRED,
    )

    assert candidate_dashboard(client)["applications"] == {
        "new": 1,
        "ai_screened": 1,
        "shortlisted": 2,
        "rejected": 1,
        "hired": 0,
        "total": 5,
    }


def test_candidate_sees_their_newest_applications_without_scores(
    client: TestClient,
    db_session: Session,
    job_factory: JobFactory,
    application_factory: ApplicationFactory,
    recruiter: User,
    candidate: User,
) -> None:
    for minute in range(DASHBOARD_LIST_SIZE + 1):
        application = application_factory(
            job_factory(recruiter, title=f"Job {minute}", status=JobStatus.PUBLISHED),
            candidate,
            created_at=at(minute),
        )
        add_score(db_session, application, overall=90)

    recent = candidate_dashboard(client)["recent_applications"]

    assert [a["job"]["title"] for a in recent] == [
        "Job 5",
        "Job 4",
        "Job 3",
        "Job 2",
        "Job 1",
    ]
    assert recent[0]["job"]["is_open"] is True
    for application in recent:
        assert "match_score" not in application
        assert "screening" not in application


def test_candidate_sees_how_many_resumes_they_keep(
    client: TestClient,
    resume_factory: ResumeFactory,
    make_candidate,
    candidate: User,
) -> None:
    resume_factory(candidate)
    resume_factory(candidate)
    resume_factory(make_candidate())

    assert candidate_dashboard(client)["resumes"] == {
        "count": 2,
        "limit": MAX_RESUMES_PER_CANDIDATE,
    }
