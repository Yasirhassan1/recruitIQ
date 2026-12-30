import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.models.application import Application, ApplicationStatus
from app.models.application_score import ApplicationScore
from app.models.education import EducationLevel
from app.models.job import Job, JobStatus
from app.models.resume import Resume
from app.models.resume_profile import ResumeProfile
from app.models.user import User, UserRole
from tests.conftest import ApplicationFactory, JobFactory, ResumeFactory, UserFactory
from tests.helpers import auth_headers

EMPTY_CANDIDATE_PROFILE = {
    "headline": None,
    "location": None,
    "phone": None,
    "linkedin_url": None,
    "website_url": None,
    "updated_at": None,
}

WEIGHTS = {"skills": 0.45, "experience": 0.25, "education": 0.15, "semantic": 0.15}


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com")


@pytest.fixture
def job(job_factory: JobFactory, recruiter: User) -> Job:
    return job_factory(recruiter, status=JobStatus.PUBLISHED)


@pytest.fixture
def resume(resume_factory: ResumeFactory, candidate: User) -> Resume:
    return resume_factory(candidate)


@pytest.fixture
def application(
    application_factory: ApplicationFactory, job: Job, candidate: User, resume: Resume
) -> Application:
    return application_factory(job, candidate, resume_id=resume.id)


def add_profile(db_session: Session, resume: Resume) -> ResumeProfile:
    profile = ResumeProfile(
        resume_id=resume.id,
        skills=["React", "TypeScript"],
        experiences=[
            {
                "title": "Frontend Engineer",
                "organization": "Acme",
                "start": "2020-01",
                "end": None,
            }
        ],
        education=[
            {
                "level": "bachelor",
                "field": "Computer Science",
                "institution": "Riverside University",
            }
        ],
        highest_education=EducationLevel.BACHELOR,
        total_experience_years=6.9,
        parser_version="rules-1",
    )
    db_session.add(profile)
    db_session.commit()
    return profile


def add_score(
    db_session: Session, application: Application, overall: int = 81
) -> ApplicationScore:
    score = ApplicationScore(
        application_id=application.id,
        overall=overall,
        skills=100,
        experience=100,
        education=None,
        semantic=40,
        weights={"skills": 0.5294, "experience": 0.2941, "semantic": 0.1765},
        explanation={
            "matched_skills": ["React", "TypeScript"],
            "missing_skills": [],
            "candidate_years": 6.9,
            "required_years": 2,
            "candidate_education": "bachelor",
            "similarity": 0.34,
        },
        scorer_version="match-1+minilm-l6-v2",
    )
    db_session.add(score)
    db_session.commit()
    return score


def add_task(
    db_session: Session, kind: AiTaskKind, target_id: uuid.UUID, status: AiTaskStatus
) -> None:
    db_session.add(AiTask(kind=kind, target_id=target_id, status=status))
    db_session.commit()


def applicants_url(job: Job) -> str:
    return f"/api/v1/recruiter/jobs/{job.id}/applications"


def screening_url(application_id: object) -> str:
    return f"/api/v1/recruiter/applications/{application_id}/screening"


def profile_url(resume_id: object) -> str:
    return f"/api/v1/resumes/{resume_id}/profile"


class TestApplicantList:
    def test_each_applicant_shows_its_score_and_screening_state(
        self,
        client: TestClient,
        db_session: Session,
        recruiter: User,
        job: Job,
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
        application: Application,
    ) -> None:
        add_score(db_session, application, overall=81)

        def applicant(email: str, *, with_resume: bool = True) -> Application:
            person = user_factory(email=email)
            resume_id = resume_factory(person).id if with_resume else None
            return application_factory(job, person, resume_id=resume_id)

        waiting = applicant("wait@example.com")
        failed = applicant("fail@example.com")
        add_task(
            db_session, AiTaskKind.SCORE_APPLICATION, failed.id, AiTaskStatus.FAILED
        )
        retrying = applicant("retry@example.com")
        for status in (AiTaskStatus.FAILED, AiTaskStatus.PENDING):
            add_task(db_session, AiTaskKind.SCORE_APPLICATION, retrying.id, status)
        legacy = applicant("old@example.com", with_resume=False)

        response = client.get(
            applicants_url(job), headers=auth_headers(client, recruiter.email)
        )

        assert response.status_code == 200
        by_id = {
            item["id"]: (item["match_score"], item["screening"])
            for item in response.json()["items"]
        }
        assert by_id == {
            str(application.id): (81, "complete"),
            str(waiting.id): (None, "in_progress"),
            str(failed.id): (None, "failed"),
            str(retrying.id): (None, "in_progress"),
            str(legacy.id): (None, "unavailable"),
        }

    def test_best_match_sorts_by_score_with_unscored_last(
        self,
        client: TestClient,
        db_session: Session,
        recruiter: User,
        job: Job,
        user_factory: UserFactory,
        application_factory: ApplicationFactory,
    ) -> None:
        applications = {
            email: application_factory(job, user_factory(email=email))
            for email in ("low@x.com", "none@x.com", "high@x.com", "mid@x.com")
        }
        for email, overall in (
            ("low@x.com", 20),
            ("high@x.com", 90),
            ("mid@x.com", 55),
        ):
            add_score(db_session, applications[email], overall=overall)

        response = client.get(
            applicants_url(job),
            params={"sort": "-match_score"},
            headers=auth_headers(client, recruiter.email),
        )

        assert [item["match_score"] for item in response.json()["items"]] == [
            90,
            55,
            20,
            None,
        ]

    def test_moving_an_applicant_returns_its_score(
        self,
        client: TestClient,
        db_session: Session,
        recruiter: User,
        application: Application,
    ) -> None:
        add_score(db_session, application, overall=73)

        response = client.patch(
            f"/api/v1/recruiter/applications/{application.id}",
            json={"status": "shortlisted"},
            headers=auth_headers(client, recruiter.email),
        )

        assert response.status_code == 200
        assert response.json()["match_score"] == 73
        assert response.json()["screening"] == "complete"


class TestApplicantScreening:
    def test_returns_score_explanation_and_profile(
        self,
        client: TestClient,
        db_session: Session,
        recruiter: User,
        resume: Resume,
        application: Application,
    ) -> None:
        add_profile(db_session, resume)
        add_score(db_session, application)

        response = client.get(
            screening_url(application.id), headers=auth_headers(client, recruiter.email)
        )

        assert response.status_code == 200
        body = response.json()
        assert body["state"] == "complete"
        score = body["score"]
        assert (score["overall"], score["education"], score["semantic"]) == (
            81,
            None,
            40,
        )
        assert score["weights"] == {
            "skills": 0.5294,
            "experience": 0.2941,
            "education": None,
            "semantic": 0.1765,
        }
        assert score["explanation"]["matched_skills"] == ["React", "TypeScript"]
        assert score["explanation"]["required_education"] is None
        assert "scorer_version" not in score
        assert body["profile"]["skills"] == ["React", "TypeScript"]
        assert body["profile"]["highest_education"] == "bachelor"
        assert body["profile"]["experiences"][0]["end"] is None

    def test_before_screening_has_run(
        self, client: TestClient, recruiter: User, application: Application
    ) -> None:
        response = client.get(
            screening_url(application.id), headers=auth_headers(client, recruiter.email)
        )

        assert response.json() == {
            "state": "in_progress",
            "score": None,
            "profile": None,
            "candidate_profile": EMPTY_CANDIDATE_PROFILE,
        }

    def test_another_recruiters_applicant_is_not_found(
        self,
        client: TestClient,
        user_factory: UserFactory,
        application: Application,
    ) -> None:
        other = user_factory(email="otto@example.com", role=UserRole.RECRUITER)

        response = client.get(
            screening_url(application.id), headers=auth_headers(client, other.email)
        )

        assert response.status_code == 404

    def test_unknown_application_is_not_found(
        self, client: TestClient, recruiter: User
    ) -> None:
        response = client.get(
            screening_url(uuid.uuid4()), headers=auth_headers(client, recruiter.email)
        )

        assert response.status_code == 404

    def test_requires_a_recruiter(
        self, client: TestClient, candidate: User, application: Application
    ) -> None:
        assert client.get(screening_url(application.id)).status_code == 401
        response = client.get(
            screening_url(application.id), headers=auth_headers(client, candidate.email)
        )
        assert response.status_code == 403


class TestCandidateProfile:
    def test_shows_what_was_extracted(
        self,
        client: TestClient,
        db_session: Session,
        candidate: User,
        resume: Resume,
        application: Application,
    ) -> None:
        add_profile(db_session, resume)
        add_score(db_session, application)

        response = client.get(
            profile_url(resume.id), headers=auth_headers(client, candidate.email)
        )

        assert response.status_code == 200
        body = response.json()
        assert body["state"] == "complete"
        assert body["profile"]["total_experience_years"] == 6.9
        assert body["profile"]["education"] == [
            {
                "level": "bachelor",
                "field": "Computer Science",
                "institution": "Riverside University",
            }
        ]
        # Candidates never see scores.
        assert "score" not in body
        assert "parser_version" not in body["profile"]

    @pytest.mark.parametrize(
        ("task_status", "state"),
        [
            (None, "in_progress"),
            (AiTaskStatus.RUNNING, "in_progress"),
            (AiTaskStatus.FAILED, "failed"),
        ],
    )
    def test_states_before_a_profile_exists(
        self,
        client: TestClient,
        db_session: Session,
        candidate: User,
        resume: Resume,
        task_status: AiTaskStatus | None,
        state: str,
    ) -> None:
        if task_status is not None:
            add_task(db_session, AiTaskKind.PARSE_RESUME, resume.id, task_status)

        response = client.get(
            profile_url(resume.id), headers=auth_headers(client, candidate.email)
        )

        assert response.json() == {"state": state, "profile": None}

    def test_another_candidates_resume_is_not_found(
        self, client: TestClient, user_factory: UserFactory, resume: Resume
    ) -> None:
        other = user_factory(email="olga@example.com")

        response = client.get(
            profile_url(resume.id), headers=auth_headers(client, other.email)
        )

        assert response.status_code == 404

    def test_requires_a_candidate(
        self, client: TestClient, recruiter: User, resume: Resume
    ) -> None:
        assert client.get(profile_url(resume.id)).status_code == 401
        response = client.get(
            profile_url(resume.id), headers=auth_headers(client, recruiter.email)
        )
        assert response.status_code == 403

    def test_candidates_own_applications_never_include_scores(
        self,
        client: TestClient,
        db_session: Session,
        candidate: User,
        application: Application,
    ) -> None:
        add_score(db_session, application)

        response = client.get(
            "/api/v1/applications", headers=auth_headers(client, candidate.email)
        )

        (item,) = response.json()["items"]
        assert "match_score" not in item
        assert "score" not in item
        assert item["status"] == ApplicationStatus.NEW.value
