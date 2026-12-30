"""Behaviour SQLite cannot show: row locks, and Postgres's own NULL ordering.

Runs only when TEST_POSTGRES_URL points at a disposable Postgres database
(never the real one: tables are created and emptied). Example:

    TEST_POSTGRES_URL=postgresql+psycopg://postgres@localhost:55433/queuetest
"""

import os
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

import app.models
from app.db.base import Base
from app.models.ai_task import AiTask, AiTaskKind
from app.models.application import Application
from app.models.application_score import ApplicationScore
from app.models.job import EmploymentType, Job, WorkplaceType
from app.models.user import User, UserRole
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.schemas.application import ApplicantFilters, ApplicantSort
from app.schemas.common import PageParams

POSTGRES_URL = os.environ.get("TEST_POSTGRES_URL")
LOCK_TIMEOUT_MS = 2000
NOW = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)

pytestmark = pytest.mark.skipif(not POSTGRES_URL, reason="TEST_POSTGRES_URL is not set")


@pytest.fixture
def pg_engine() -> Iterator[Engine]:
    assert POSTGRES_URL is not None
    # A claim that waits on another worker's lock fails fast instead of hanging.
    engine = create_engine(
        POSTGRES_URL, connect_args={"options": f"-c lock_timeout={LOCK_TIMEOUT_MS}"}
    )
    assert app.models.__all__  # every table is registered
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def factory(pg_engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=pg_engine, expire_on_commit=False)


def test_concurrent_workers_never_claim_the_same_task(
    factory: sessionmaker[Session],
) -> None:
    with factory() as setup:
        setup.add_all(
            AiTask(kind=AiTaskKind.PARSE_RESUME, target_id=uuid.uuid4(), run_after=NOW)
            for _ in range(2)
        )
        setup.commit()

    # Three workers claim at once; none has committed yet.
    sessions: list[Session] = [factory() for _ in range(3)]
    try:
        first, second, third = (
            AiTaskRepository(session).claim_next(NOW) for session in sessions
        )

        assert first is not None
        assert second is not None
        assert first.id != second.id
        assert third is None
    finally:
        for session in sessions:
            session.rollback()
            session.close()


def test_best_match_puts_unscored_applicants_last(
    factory: sessionmaker[Session],
) -> None:
    # Postgres sorts NULL first in descending order unless told otherwise.
    with factory() as session:
        recruiter = User(
            email="rita@example.com",
            password_hash="x",
            full_name="Rita",
            role=UserRole.RECRUITER,
        )
        session.add(recruiter)
        session.flush()
        job = Job(
            recruiter_id=recruiter.id,
            title="Engineer",
            description="Builds things.",
            employment_type=EmploymentType.FULL_TIME,
            workplace_type=WorkplaceType.REMOTE,
        )
        session.add(job)
        session.flush()
        for index, overall in enumerate((40, None, 90)):
            candidate = User(
                email=f"c{index}@example.com",
                password_hash="x",
                full_name=f"C{index}",
                role=UserRole.CANDIDATE,
            )
            session.add(candidate)
            session.flush()
            application = Application(job_id=job.id, candidate_id=candidate.id)
            session.add(application)
            session.flush()
            if overall is not None:
                session.add(
                    ApplicationScore(
                        application_id=application.id,
                        overall=overall,
                        semantic=overall,
                        weights={"semantic": 1.0},
                        explanation={},
                        scorer_version="test",
                    )
                )
        session.commit()

        items, total = ApplicationRepository(session).list_for_job(
            job.id,
            ApplicantFilters(sort=ApplicantSort.BEST_MATCH),
            PageParams(page=1, page_size=10),
        )

    assert total == 3
    assert [a.score.overall if a.score else None for a in items] == [90, 40, None]
