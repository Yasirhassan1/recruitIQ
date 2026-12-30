import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.repositories.ai_task_repository import AiTaskRepository

NOW = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
PARSE = AiTaskKind.PARSE_RESUME
SCORE = AiTaskKind.SCORE_APPLICATION


@pytest.fixture
def tasks(db_session: Session) -> AiTaskRepository:
    return AiTaskRepository(db_session)


def _add(db_session: Session, **values: object) -> AiTask:
    task = AiTask(
        **{"kind": PARSE, "target_id": uuid.uuid4(), "run_after": NOW, **values}
    )
    db_session.add(task)
    db_session.commit()
    return task


def _all(db_session: Session) -> list[AiTask]:
    return list(db_session.scalars(select(AiTask)))


class TestEnqueue:
    def test_adds_one_pending_task_per_target(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        targets = [uuid.uuid4(), uuid.uuid4()]

        tasks.enqueue(SCORE, targets)

        added = _all(db_session)
        assert sorted(t.target_id for t in added) == sorted(targets)
        assert {(t.kind, t.status, t.attempts) for t in added} == {
            (SCORE, AiTaskStatus.PENDING, 0)
        }

    def test_skips_targets_that_already_have_a_pending_task(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        target = uuid.uuid4()
        tasks.enqueue(PARSE, [target])

        tasks.enqueue(PARSE, [target, target])

        assert len(_all(db_session)) == 1

    def test_a_running_task_does_not_count(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        # It may have read the target before the change that asks for new work.
        running = _add(db_session, status=AiTaskStatus.RUNNING)

        tasks.enqueue(PARSE, [running.target_id])

        assert [t.status for t in _all(db_session)].count(AiTaskStatus.PENDING) == 1

    def test_a_pending_task_of_another_kind_does_not_count(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        other = _add(db_session, kind=SCORE)

        tasks.enqueue(PARSE, [other.target_id])

        assert len(_all(db_session)) == 2

    def test_nothing_to_enqueue_is_a_no_op(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        tasks.enqueue(PARSE, [])

        assert _all(db_session) == []


class TestClaimNext:
    def test_claims_the_oldest_due_task(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        _add(db_session, run_after=NOW - timedelta(minutes=1))
        oldest = _add(db_session, run_after=NOW - timedelta(minutes=5))

        claimed = tasks.claim_next(NOW)

        assert claimed is not None
        assert claimed.id == oldest.id
        assert claimed.status == AiTaskStatus.RUNNING
        assert claimed.attempts == 1
        assert claimed.locked_at is not None

    def test_skips_tasks_not_yet_due_and_not_pending(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        _add(db_session, run_after=NOW + timedelta(seconds=1))
        for status in (AiTaskStatus.RUNNING, AiTaskStatus.DONE, AiTaskStatus.FAILED):
            _add(db_session, status=status)

        assert tasks.claim_next(NOW) is None

    def test_a_claimed_task_is_not_claimed_again(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        _add(db_session)

        assert tasks.claim_next(NOW) is not None
        assert tasks.claim_next(NOW) is None


class TestHasUnfinished:
    @pytest.mark.parametrize(
        ("status", "expected"),
        [
            (AiTaskStatus.PENDING, True),
            (AiTaskStatus.RUNNING, True),
            (AiTaskStatus.DONE, False),
            (AiTaskStatus.FAILED, False),
        ],
    )
    def test_reports_pending_or_running_tasks(
        self,
        db_session: Session,
        tasks: AiTaskRepository,
        status: AiTaskStatus,
        expected: bool,
    ) -> None:
        task = _add(db_session, status=status)

        assert tasks.has_unfinished(PARSE, task.target_id) is expected
        assert tasks.has_unfinished(SCORE, task.target_id) is False


class TestReleaseStale:
    def test_retries_or_fails_tasks_locked_too_long(
        self, db_session: Session, tasks: AiTaskRepository
    ) -> None:
        cutoff = NOW - timedelta(minutes=10)
        old_lock = cutoff - timedelta(seconds=1)
        retry = _add(
            db_session, status=AiTaskStatus.RUNNING, locked_at=old_lock, attempts=2
        )
        give_up = _add(
            db_session, status=AiTaskStatus.RUNNING, locked_at=old_lock, attempts=3
        )
        fresh = _add(db_session, status=AiTaskStatus.RUNNING, locked_at=NOW, attempts=1)

        released = tasks.release_stale(cutoff, max_attempts=3)
        db_session.commit()
        db_session.expire_all()

        assert released == 2
        assert (retry.status, retry.locked_at) == (AiTaskStatus.PENDING, None)
        assert (give_up.status, give_up.last_error) == (
            AiTaskStatus.FAILED,
            "LockExpired",
        )
        assert fresh.status == AiTaskStatus.RUNNING
