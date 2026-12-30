import logging
import threading
import uuid
from collections.abc import Callable, Mapping
from datetime import datetime, timedelta
from typing import Protocol

from sqlalchemy.orm import Session, sessionmaker

from app.core.exceptions import TaskNotReadyError
from app.models.ai_task import LAST_ERROR_MAX_LENGTH, AiTaskKind, AiTaskStatus, utc_now
from app.repositories.ai_task_repository import AiTaskRepository

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
# Wait before attempt n+1 is RETRY_BASE_DELAY * RETRY_BACKOFF_FACTOR ** (n - 1).
RETRY_BASE_DELAY = timedelta(seconds=30)
RETRY_BACKOFF_FACTOR = 4
# A task running longer than this is taken to belong to a worker that died.
LOCK_TIMEOUT = timedelta(minutes=10)
STALE_CHECK_INTERVAL = timedelta(minutes=1)


class TaskHandler(Protocol):
    """Does one task's work in `session`. It must not commit: the runner commits
    the work together with marking the task done."""

    def __call__(self, session: Session, target_id: uuid.UUID) -> None: ...


def retry_delay(attempts: int) -> timedelta:
    return RETRY_BASE_DELAY * RETRY_BACKOFF_FACTOR ** (attempts - 1)


class TaskRunner:
    """Claims queued AI tasks one at a time and runs the handler for each."""

    def __init__(
        self,
        session_factory: sessionmaker[Session],
        handlers: Mapping[AiTaskKind, TaskHandler],
        clock: Callable[[], datetime] = utc_now,
    ) -> None:
        missing = set(AiTaskKind) - set(handlers)
        if missing:
            raise ValueError(f"No handler for: {sorted(missing)}")
        self._session_factory = session_factory
        self._handlers = dict(handlers)
        self._clock = clock

    def run_once(self) -> bool:
        """Run the next due task, if any. Returns whether there was one."""
        claimed = self._claim()
        if claimed is None:
            return False
        task_id, kind, target_id, attempts = claimed
        log_fields = {"task_id": str(task_id), "kind": kind.value}
        try:
            with self._session_factory() as session:
                try:
                    self._handlers[kind](session, target_id)
                except TaskNotReadyError as exc:
                    # Not a failure: keep what the handler did (it may have
                    # queued the work it waits for) and try again later.
                    self._postpone(session, task_id, exc.retry_after)
                    session.commit()
                    logger.info("AI task postponed", extra=log_fields)
                    return True
                self._finish(session, task_id, AiTaskStatus.DONE, error=None)
                session.commit()
        except Exception as exc:  # noqa: BLE001  (any failure is retried or recorded)
            self._record_failure(task_id, attempts, exc)
            # The type only: a message or traceback can quote resume text.
            logger.warning(
                "AI task failed",
                extra={**log_fields, "attempts": attempts, "error": type(exc).__name__},
            )
        else:
            logger.info("AI task done", extra=log_fields)
        return True

    def release_stale(self) -> int:
        with self._session_factory() as session:
            released = AiTaskRepository(session).release_stale(
                self._clock() - LOCK_TIMEOUT, MAX_ATTEMPTS
            )
            session.commit()
        if released:
            logger.warning("Released stale AI tasks", extra={"count": released})
        return released

    def run_forever(self, stop: threading.Event, poll_interval: float) -> None:
        """Work until `stop` is set. A task in progress always finishes first."""
        logger.info("AI worker started")
        next_stale_check = self._clock()
        while not stop.is_set():
            try:
                if self._clock() >= next_stale_check:
                    self.release_stale()
                    next_stale_check = self._clock() + STALE_CHECK_INTERVAL
                worked = self.run_once()
            except Exception as exc:  # noqa: BLE001  (e.g. the database is down)
                logger.error(
                    "AI worker cannot reach the queue",
                    extra={"error": type(exc).__name__},
                )
                worked = False
            if not worked:
                stop.wait(poll_interval)
        logger.info("AI worker stopped")

    def _claim(self) -> tuple[uuid.UUID, AiTaskKind, uuid.UUID, int] | None:
        with self._session_factory() as session:
            task = AiTaskRepository(session).claim_next(self._clock())
            if task is None:
                session.rollback()
                return None
            claimed = (task.id, task.kind, task.target_id, task.attempts)
            session.commit()
        return claimed

    def _postpone(self, session: Session, task_id: uuid.UUID, delay: timedelta) -> None:
        task = AiTaskRepository(session).get(task_id)
        if task is not None:
            task.status = AiTaskStatus.PENDING
            task.attempts -= 1
            task.locked_at = None
            task.run_after = self._clock() + delay

    def _record_failure(
        self, task_id: uuid.UUID, attempts: int, exc: Exception
    ) -> None:
        error = type(exc).__name__[:LAST_ERROR_MAX_LENGTH]
        with self._session_factory() as session:
            if attempts >= MAX_ATTEMPTS:
                self._finish(session, task_id, AiTaskStatus.FAILED, error=error)
            else:
                task = AiTaskRepository(session).get(task_id)
                if task is not None:
                    task.status = AiTaskStatus.PENDING
                    task.locked_at = None
                    task.last_error = error
                    task.run_after = self._clock() + retry_delay(attempts)
            session.commit()

    @staticmethod
    def _finish(
        session: Session, task_id: uuid.UUID, status: AiTaskStatus, error: str | None
    ) -> None:
        task = AiTaskRepository(session).get(task_id)
        if task is not None:
            task.status = status
            task.locked_at = None
            task.last_error = error
