import uuid
from collections.abc import Iterable
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus

_UNFINISHED = (AiTaskStatus.PENDING, AiTaskStatus.RUNNING)


class AiTaskRepository:
    """Database access for the AI task queue. Does not commit; the caller does."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def enqueue(self, kind: AiTaskKind, target_ids: Iterable[uuid.UUID]) -> None:
        """Add a pending task for each target that does not already have one.

        A running task does not count: it may have read the target before the
        change that asks for this task. Tasks are idempotent, so a duplicate
        from two concurrent requests costs work, not correctness.
        """
        wanted = list(dict.fromkeys(target_ids))
        if not wanted:
            return
        already_pending = set(
            self._session.scalars(
                select(AiTask.target_id).where(
                    AiTask.kind == kind,
                    AiTask.status == AiTaskStatus.PENDING,
                    AiTask.target_id.in_(wanted),
                )
            )
        )
        self._session.add_all(
            AiTask(kind=kind, target_id=target_id)
            for target_id in wanted
            if target_id not in already_pending
        )
        self._session.flush()

    def claim_next(self, now: datetime) -> AiTask | None:
        """Lock the oldest due pending task and mark it running.

        SKIP LOCKED lets several workers claim at once without blocking or
        taking the same task. (SQLite, used in tests, has no row locks.)
        """
        task = self._session.scalars(
            select(AiTask)
            .where(AiTask.status == AiTaskStatus.PENDING, AiTask.run_after <= now)
            .order_by(AiTask.run_after, AiTask.id)
            .limit(1)
            .with_for_update(skip_locked=True)
        ).one_or_none()
        if task is None:
            return None
        task.status = AiTaskStatus.RUNNING
        task.locked_at = now
        task.attempts += 1
        self._session.flush()
        return task

    def get(self, task_id: uuid.UUID) -> AiTask | None:
        return self._session.get(AiTask, task_id)

    def has_unfinished(self, kind: AiTaskKind, target_id: uuid.UUID) -> bool:
        return self._exists(kind, target_id, _UNFINISHED)

    def has_failed(self, kind: AiTaskKind, target_id: uuid.UUID) -> bool:
        return self._exists(kind, target_id, (AiTaskStatus.FAILED,))

    def failed_targets(
        self, kind: AiTaskKind, target_ids: Iterable[uuid.UUID]
    ) -> set[uuid.UUID]:
        """The targets whose task failed for good: failed, with no retry queued."""
        wanted = list(target_ids)
        if not wanted:
            return set()

        def targets(*statuses: AiTaskStatus) -> set[uuid.UUID]:
            return set(
                self._session.scalars(
                    select(AiTask.target_id).where(
                        AiTask.kind == kind,
                        AiTask.target_id.in_(wanted),
                        AiTask.status.in_(statuses),
                    )
                )
            )

        return targets(AiTaskStatus.FAILED) - targets(*_UNFINISHED)

    def _exists(
        self,
        kind: AiTaskKind,
        target_id: uuid.UUID,
        statuses: tuple[AiTaskStatus, ...],
    ) -> bool:
        statement = select(AiTask.id).where(
            AiTask.kind == kind,
            AiTask.target_id == target_id,
            AiTask.status.in_(statuses),
        )
        return self._session.scalars(statement.limit(1)).first() is not None

    def release_stale(self, locked_before: datetime, max_attempts: int) -> int:
        """Tasks left running by a worker that died: retry them, or fail those
        out of attempts. Returns how many were released."""
        stale = (
            AiTask.status == AiTaskStatus.RUNNING,
            AiTask.locked_at < locked_before,
        )
        retried = self._session.execute(
            update(AiTask)
            .where(*stale, AiTask.attempts < max_attempts)
            .values(status=AiTaskStatus.PENDING, locked_at=None)
        ).rowcount
        failed = self._session.execute(
            update(AiTask)
            .where(*stale, AiTask.attempts >= max_attempts)
            .values(
                status=AiTaskStatus.FAILED, locked_at=None, last_error="LockExpired"
            )
        ).rowcount
        return retried + failed
