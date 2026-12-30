"""Run the AI worker:

    uv run --group ai python -m app.worker            # work through the queue
    uv run python -m app.worker backfill              # queue data from before AI screening

Stop it with Ctrl+C (or SIGTERM); a task in progress finishes first.
"""

import argparse
import logging
import signal
import threading
from collections.abc import Sequence

from app.ai.embedding import SbertEmbedder
from app.ai.parsing import RuleBasedParser
from app.ai.scoring import MatchScorer
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import get_session_factory
from app.services.screening_service import queue_unscreened
from app.worker.handlers import build_handlers
from app.worker.runner import TaskRunner

logger = logging.getLogger("app.worker")


def _backfill() -> None:
    with get_session_factory()() as session:
        resumes, applications = queue_unscreened(session)
        session.commit()
    logger.info(
        "Queued screening for existing data",
        extra={"resumes": resumes, "applications": applications},
    )


def _run(poll_interval: float) -> None:
    stop = threading.Event()
    for signal_number in (signal.SIGINT, signal.SIGTERM):
        signal.signal(signal_number, lambda *_: stop.set())

    embedder = SbertEmbedder()
    # Load the model now: a broken install fails at start, not on the first task.
    embedder.embed(["warm up"])
    scorer = MatchScorer(embedder)
    runner = TaskRunner(
        get_session_factory(), build_handlers(RuleBasedParser(), scorer)
    )
    runner.run_forever(stop, poll_interval)


def main(argv: Sequence[str] | None = None) -> None:
    arguments = argparse.ArgumentParser(prog="python -m app.worker")
    arguments.add_argument(
        "command", nargs="?", choices=("run", "backfill"), default="run"
    )
    command = arguments.parse_args(argv).command

    settings = get_settings()
    configure_logging(settings.log_level)
    if command == "backfill":
        _backfill()
    else:
        _run(settings.ai_worker_poll_seconds)


if __name__ == "__main__":
    main()
