import logging
import threading
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.orm import Session, sessionmaker

from app.core.exceptions import TaskNotReadyError
from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.models.user import User
from app.worker.runner import (
    LOCK_TIMEOUT,
    MAX_ATTEMPTS,
    TaskHandler,
    TaskRunner,
    retry_delay,
)
from tests.conftest import UserFactory

START = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
SECRET_TEXT = "Jane's phone is 0300-1234567"


class FakeClock:
    def __init__(self) -> None:
        self.now = START

    def __call__(self) -> datetime:
        return self.now


class RecordingHandler:
    """Renames the target user, so tests can see whether its work was kept.
    Fails with `error` while it is set."""

    def __init__(self) -> None:
        self.calls: list[uuid.UUID] = []
        self.error: Exception | None = None

    def __call__(self, session: Session, target_id: uuid.UUID) -> None:
        self.calls.append(target_id)
        user = session.get(User, target_id)
        if user is not None:
            user.full_name = "Renamed by task"
            session.flush()
        if self.error is not None:
            raise self.error


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def handler() -> RecordingHandler:
    return RecordingHandler()


@pytest.fixture
def runner(
    session_factory: sessionmaker[Session], handler: RecordingHandler, clock: FakeClock
) -> TaskRunner:
    handlers: dict[AiTaskKind, TaskHandler] = {kind: handler for kind in AiTaskKind}
    return TaskRunner(session_factory, handlers, clock=clock)


@pytest.fixture
def target(user_factory: UserFactory) -> User:
    return user_factory()


def _enqueue(db_session: Session, target_id: uuid.UUID, **values: object) -> AiTask:
    task = AiTask(
        **{
            "kind": AiTaskKind.PARSE_RESUME,
            "target_id": target_id,
            "run_after": START,
            **values,
        }
    )
    db_session.add(task)
    db_session.commit()
    return task


def _reload(db_session: Session, row: object) -> None:
    db_session.expire_all()
    db_session.refresh(row)


def test_every_task_kind_needs_a_handler(
    session_factory: sessionmaker[Session], handler: RecordingHandler
) -> None:
    with pytest.raises(ValueError, match="score_application"):
        TaskRunner(session_factory, {AiTaskKind.PARSE_RESUME: handler})


def test_returns_false_when_nothing_is_due(
    runner: TaskRunner, db_session: Session, target: User
) -> None:
    _enqueue(db_session, target.id, run_after=START + timedelta(seconds=1))

    assert runner.run_once() is False


def test_success_keeps_the_work_and_marks_the_task_done(
    runner: TaskRunner, handler: RecordingHandler, db_session: Session, target: User
) -> None:
    task = _enqueue(db_session, target.id)

    assert runner.run_once() is True

    _reload(db_session, task)
    _reload(db_session, target)
    assert handler.calls == [target.id]
    assert (task.status, task.attempts, task.locked_at) == (AiTaskStatus.DONE, 1, None)
    assert target.full_name == "Renamed by task"


def test_failure_discards_the_work_and_retries_with_backoff(
    runner: TaskRunner,
    handler: RecordingHandler,
    clock: FakeClock,
    db_session: Session,
    target: User,
) -> None:
    task = _enqueue(db_session, target.id)
    handler.error = RuntimeError("boom")

    runner.run_once()

    _reload(db_session, task)
    _reload(db_session, target)
    assert target.full_name != "Renamed by task"
    assert (task.status, task.attempts, task.last_error) == (
        AiTaskStatus.PENDING,
        1,
        "RuntimeError",
    )
    # Not due again until the backoff has passed.
    assert runner.run_once() is False
    clock.now = START + retry_delay(1)
    assert runner.run_once() is True


def test_backoff_grows_with_each_attempt() -> None:
    assert retry_delay(1) < retry_delay(2) < retry_delay(3)


def test_gives_up_after_the_last_attempt(
    runner: TaskRunner,
    handler: RecordingHandler,
    clock: FakeClock,
    db_session: Session,
    target: User,
) -> None:
    task = _enqueue(db_session, target.id)
    handler.error = RuntimeError("boom")

    for attempt in range(1, MAX_ATTEMPTS + 1):
        assert runner.run_once() is True
        clock.now += retry_delay(attempt)

    assert runner.run_once() is False
    _reload(db_session, task)
    assert (task.status, task.attempts) == (AiTaskStatus.FAILED, MAX_ATTEMPTS)
    assert len(handler.calls) == MAX_ATTEMPTS


def test_error_messages_are_never_stored_or_logged(
    runner: TaskRunner,
    handler: RecordingHandler,
    db_session: Session,
    target: User,
    caplog: pytest.LogCaptureFixture,
) -> None:
    task = _enqueue(db_session, target.id)
    handler.error = ValueError(SECRET_TEXT)

    with caplog.at_level(logging.DEBUG, logger="app"):
        runner.run_once()

    _reload(db_session, task)
    assert task.last_error == "ValueError"
    assert SECRET_TEXT not in caplog.text
    assert all(record.exc_info is None for record in caplog.records)


def test_not_ready_keeps_the_work_and_postpones_without_using_an_attempt(
    runner: TaskRunner,
    handler: RecordingHandler,
    clock: FakeClock,
    db_session: Session,
    target: User,
) -> None:
    task = _enqueue(db_session, target.id)
    handler.error = TaskNotReadyError(timedelta(seconds=15))

    runner.run_once()

    _reload(db_session, task)
    _reload(db_session, target)
    assert (task.status, task.attempts) == (AiTaskStatus.PENDING, 0)
    assert target.full_name == "Renamed by task"
    assert runner.run_once() is False
    clock.now = START + timedelta(seconds=15)
    handler.error = None
    assert runner.run_once() is True


def test_a_task_whose_target_is_gone_still_finishes(
    runner: TaskRunner, db_session: Session
) -> None:
    task = _enqueue(db_session, uuid.uuid4())

    runner.run_once()

    _reload(db_session, task)
    assert task.status == AiTaskStatus.DONE


def test_release_stale_frees_tasks_of_a_dead_worker(
    runner: TaskRunner, clock: FakeClock, db_session: Session, target: User
) -> None:
    task = _enqueue(
        db_session,
        target.id,
        status=AiTaskStatus.RUNNING,
        attempts=1,
        locked_at=START - LOCK_TIMEOUT - timedelta(seconds=1),
    )

    assert runner.release_stale() == 1

    _reload(db_session, task)
    assert task.status == AiTaskStatus.PENDING
    assert runner.run_once() is True


class TestRunForever:
    def test_works_through_the_queue_then_stops_when_asked(
        self,
        session_factory: sessionmaker[Session],
        db_session: Session,
        user_factory: UserFactory,
    ) -> None:
        stop = threading.Event()
        targets = [user_factory(email=f"u{i}@example.com").id for i in range(3)]
        for target_id in targets:
            _enqueue(db_session, target_id)
        seen: list[uuid.UUID] = []

        def handle(_: Session, target_id: uuid.UUID) -> None:
            seen.append(target_id)
            if len(seen) == len(targets):
                stop.set()

        runner = TaskRunner(
            session_factory, dict.fromkeys(AiTaskKind, handle), clock=lambda: START
        )
        runner.run_forever(stop, poll_interval=0)

        assert sorted(seen) == sorted(targets)

    def test_keeps_running_when_the_database_is_unreachable(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        stop = threading.Event()
        attempts: list[int] = []

        def broken_session() -> Session:
            attempts.append(1)
            if len(attempts) >= 3:
                stop.set()
            raise ConnectionError("database down")

        runner = TaskRunner(
            broken_session,  # type: ignore[arg-type]
            dict.fromkeys(AiTaskKind, RecordingHandler()),
        )
        with caplog.at_level(logging.ERROR, logger="app"):
            runner.run_forever(stop, poll_interval=0)

        assert len(attempts) >= 3
        assert "cannot reach the queue" in caplog.text
