import os
import subprocess
import sys
from pathlib import Path

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

import app.worker.__main__ as worker_main
from app.models.ai_task import AiTask, AiTaskKind
from app.models.user import User
from tests.conftest import ResumeFactory, UserFactory

BACKEND_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory()


def test_backfill_queues_existing_resumes(
    monkeypatch: pytest.MonkeyPatch,
    session_factory: sessionmaker[Session],
    db_session: Session,
    resume_factory: ResumeFactory,
    candidate: User,
) -> None:
    resume = resume_factory(candidate)
    monkeypatch.setattr(worker_main, "get_session_factory", lambda: session_factory)

    worker_main.main(["backfill"])

    tasks = db_session.scalars(select(AiTask)).all()
    assert [(t.kind, t.target_id) for t in tasks] == [
        (AiTaskKind.PARSE_RESUME, resume.id)
    ]


def test_rejects_unknown_commands() -> None:
    with pytest.raises(SystemExit):
        worker_main.main(["explode"])


def test_importing_the_ai_code_does_not_load_torch() -> None:
    # The API imports the same modules; the model loads only in the worker.
    code = (
        "import sys, app.worker.__main__, app.services.screening_service; "
        "assert 'torch' not in sys.modules; "
        "assert 'sentence_transformers' not in sys.modules"
    )
    env_overrides = {
        "DATABASE_URL": "sqlite+pysqlite:///:memory:",
        "JWT_SECRET_KEY": "x" * 40,
        "SUPABASE_URL": "https://storage.test",
        "SUPABASE_SERVICE_KEY": "test",
    }
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND_ROOT,
        env={**os.environ, **env_overrides},
        capture_output=True,
        text=True,
        check=False,
    )

    assert result.returncode == 0, result.stderr
