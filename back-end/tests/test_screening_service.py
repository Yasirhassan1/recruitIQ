import itertools
import logging
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.ai.parsing import RULE_BASED_PARSER_VERSION, RuleBasedParser
from app.ai.scoring import MatchScorer
from app.core.exceptions import TaskNotReadyError
from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.models.application import Application, ApplicationStatus
from app.models.application_score import ApplicationScore
from app.models.education import EducationLevel
from app.models.job import Job, JobStatus
from app.models.resume import Resume
from app.models.resume_profile import ResumeProfile
from app.models.user import User, UserRole
from app.services.screening_service import (
    ResumeNotParsedError,
    ScreeningService,
    queue_unscreened,
)
from app.worker.handlers import build_handlers
from app.worker.runner import TaskRunner
from tests.conftest import ApplicationFactory, JobFactory, ResumeFactory, UserFactory
from tests.documents import make_pdf
from tests.fakes import HashingEmbedder

TODAY = date(2026, 12, 29)
MAX_RUNS = 10
RESUME = """Cara Khan
Experience
Frontend Engineer | Acme | Jan 2020 - Dec 2023
Education
BS Computer Science, Riverside University
Skills
React, TypeScript
"""


@pytest.fixture
def parser() -> RuleBasedParser:
    return RuleBasedParser(today=lambda: TODAY)


@pytest.fixture
def scorer() -> MatchScorer:
    return MatchScorer(HashingEmbedder())


@pytest.fixture
def service(
    db_session: Session, parser: RuleBasedParser, scorer: MatchScorer
) -> ScreeningService:
    return ScreeningService(db_session, parser, scorer)


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com")


@pytest.fixture
def job(job_factory: JobFactory, user_factory: UserFactory) -> Job:
    recruiter = user_factory(email="rita@example.com", role=UserRole.RECRUITER)
    return job_factory(
        recruiter,
        status=JobStatus.PUBLISHED,
        required_skills=["React", "TypeScript", "GraphQL"],
        min_experience_years=2,
        required_education=EducationLevel.BACHELOR,
    )


@pytest.fixture
def resume(resume_factory: ResumeFactory, candidate: User) -> Resume:
    return resume_factory(candidate, content=make_pdf(RESUME))


@pytest.fixture
def application(
    application_factory: ApplicationFactory, job: Job, candidate: User, resume: Resume
) -> Application:
    return application_factory(job, candidate, resume_id=resume.id)


def _pending(db_session: Session) -> list[tuple[AiTaskKind, object]]:
    rows = db_session.scalars(
        select(AiTask).where(AiTask.status == AiTaskStatus.PENDING)
    )
    return [(task.kind, task.target_id) for task in rows]


def _profile(db_session: Session, resume: Resume) -> ResumeProfile | None:
    return db_session.scalars(
        select(ResumeProfile).where(ResumeProfile.resume_id == resume.id)
    ).one_or_none()


def _score(db_session: Session, application: Application) -> ApplicationScore | None:
    return db_session.scalars(
        select(ApplicationScore).where(
            ApplicationScore.application_id == application.id
        )
    ).one_or_none()


class TestParseResume:
    def test_saves_the_profile_and_queues_scoring(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
    ) -> None:
        service.parse_resume(resume.id)

        profile = _profile(db_session, resume)
        assert profile is not None
        assert profile.skills == ["TypeScript", "React"]
        assert profile.experiences == [
            {
                "title": "Frontend Engineer",
                "organization": "Acme",
                "start": "2020-01",
                "end": "2023-12",
            }
        ]
        assert profile.education == [
            {
                "level": "bachelor",
                "field": "Computer Science",
                "institution": "Riverside University",
            }
        ]
        assert profile.highest_education is EducationLevel.BACHELOR
        assert profile.total_experience_years == 4.0
        assert profile.parser_version == RULE_BASED_PARSER_VERSION
        assert _pending(db_session) == [(AiTaskKind.SCORE_APPLICATION, application.id)]

    def test_parsing_again_updates_the_same_profile(
        self, service: ScreeningService, db_session: Session, resume: Resume
    ) -> None:
        service.parse_resume(resume.id)
        service.parse_resume(resume.id)

        profiles = db_session.scalars(select(ResumeProfile)).all()
        assert len(profiles) == 1

    def test_a_deleted_resume_is_skipped(
        self, service: ScreeningService, db_session: Session, resume: Resume
    ) -> None:
        db_session.delete(resume)
        db_session.commit()

        service.parse_resume(resume.id)

        assert db_session.scalars(select(ResumeProfile)).all() == []


class TestScoreApplication:
    def test_scores_and_moves_new_to_ai_screened(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
    ) -> None:
        service.parse_resume(resume.id)

        service.score_application(application.id)

        score = _score(db_session, application)
        assert score is not None
        assert (score.skills, score.experience, score.education) == (67, 100, 100)
        assert 0 <= score.semantic <= 100
        assert score.explanation["missing_skills"] == ["GraphQL"]
        assert score.weights == {
            "skills": 0.45,
            "experience": 0.25,
            "education": 0.15,
            "semantic": 0.15,
        }
        assert score.scorer_version == "match-1+hashing-test"
        db_session.refresh(application)
        assert application.status is ApplicationStatus.AI_SCREENED

    @pytest.mark.parametrize(
        "stage",
        [
            ApplicationStatus.SHORTLISTED,
            ApplicationStatus.REJECTED,
            ApplicationStatus.HIRED,
            ApplicationStatus.AI_SCREENED,
        ],
    )
    def test_never_changes_a_stage_past_new(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
        stage: ApplicationStatus,
    ) -> None:
        application.status = stage
        db_session.commit()
        service.parse_resume(resume.id)

        service.score_application(application.id)

        db_session.refresh(application)
        assert application.status is stage
        assert _score(db_session, application) is not None

    def test_rescoring_updates_the_same_score(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
        job: Job,
    ) -> None:
        service.parse_resume(resume.id)
        service.score_application(application.id)
        job.required_skills = ["React"]
        db_session.flush()

        service.score_application(application.id)

        scores = db_session.scalars(select(ApplicationScore)).all()
        assert len(scores) == 1
        assert scores[0].skills == 100

    def test_waits_while_the_resume_is_being_parsed(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
    ) -> None:
        db_session.add(AiTask(kind=AiTaskKind.PARSE_RESUME, target_id=resume.id))
        db_session.flush()

        with pytest.raises(TaskNotReadyError):
            service.score_application(application.id)

        assert _score(db_session, application) is None

    def test_queues_parsing_for_a_resume_never_parsed(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
    ) -> None:
        with pytest.raises(TaskNotReadyError):
            service.score_application(application.id)

        assert _pending(db_session) == [(AiTaskKind.PARSE_RESUME, resume.id)]

    def test_fails_when_the_resume_could_not_be_parsed(
        self,
        service: ScreeningService,
        db_session: Session,
        resume: Resume,
        application: Application,
    ) -> None:
        db_session.add(
            AiTask(
                kind=AiTaskKind.PARSE_RESUME,
                target_id=resume.id,
                status=AiTaskStatus.FAILED,
            )
        )
        db_session.flush()

        with pytest.raises(ResumeNotParsedError):
            service.score_application(application.id)

        assert _pending(db_session) == []

    def test_an_application_without_a_resume_is_skipped(
        self,
        service: ScreeningService,
        db_session: Session,
        application_factory: ApplicationFactory,
        job: Job,
        user_factory: UserFactory,
    ) -> None:
        legacy = application_factory(job, user_factory(email="old@example.com"))

        service.score_application(legacy.id)

        assert _score(db_session, legacy) is None


def test_queue_unscreened_covers_data_from_before_screening(
    service: ScreeningService,
    db_session: Session,
    resume_factory: ResumeFactory,
    candidate: User,
    resume: Resume,
    application: Application,
) -> None:
    unparsed = resume_factory(candidate, file_name="second.pdf")
    service.parse_resume(resume.id)
    db_session.query(AiTask).delete()
    db_session.flush()

    assert queue_unscreened(db_session) == (1, 1)
    assert sorted(_pending(db_session), key=str) == sorted(
        [
            (AiTaskKind.PARSE_RESUME, unparsed.id),
            (AiTaskKind.SCORE_APPLICATION, application.id),
        ],
        key=str,
    )


def test_the_worker_screens_an_application_end_to_end(
    session_factory: sessionmaker[Session],
    db_session: Session,
    parser: RuleBasedParser,
    scorer: MatchScorer,
    resume: Resume,
    application: Application,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # As after an upload and an application, before the parse has run.
    db_session.add_all(
        [
            AiTask(kind=AiTaskKind.SCORE_APPLICATION, target_id=application.id),
            AiTask(kind=AiTaskKind.PARSE_RESUME, target_id=resume.id),
        ]
    )
    db_session.commit()
    # Each reading is a minute later, so postponed tasks soon fall due.
    ticks = itertools.count(1)
    start = datetime.now(UTC)
    runner = TaskRunner(
        session_factory,
        build_handlers(parser, scorer),
        clock=lambda: start + timedelta(minutes=next(ticks)),
    )

    with caplog.at_level(logging.DEBUG, logger="app"):
        runs = 0
        while runner.run_once():
            runs += 1
            assert runs < MAX_RUNS

    db_session.expire_all()
    assert _score(db_session, application) is not None
    assert db_session.get_one(Application, application.id).status is (
        ApplicationStatus.AI_SCREENED
    )
    statuses = set(db_session.scalars(select(AiTask.status)))
    assert statuses == {AiTaskStatus.DONE}
    # Resume content never reaches the logs.
    for fragment in ("Cara Khan", "Acme", "Riverside"):
        assert fragment not in caplog.text
