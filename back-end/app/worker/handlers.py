import uuid

from sqlalchemy.orm import Session

from app.ai.scoring import MatchScorer
from app.ai.types import ResumeParser
from app.models.ai_task import AiTaskKind
from app.services.screening_service import ScreeningService
from app.worker.runner import TaskHandler


def build_handlers(
    parser: ResumeParser, scorer: MatchScorer
) -> dict[AiTaskKind, TaskHandler]:
    """The work to do for each kind of task."""

    def parse_resume(session: Session, resume_id: uuid.UUID) -> None:
        ScreeningService(session, parser, scorer).parse_resume(resume_id)

    def score_application(session: Session, application_id: uuid.UUID) -> None:
        ScreeningService(session, parser, scorer).score_application(application_id)

    return {
        AiTaskKind.PARSE_RESUME: parse_resume,
        AiTaskKind.SCORE_APPLICATION: score_application,
    }
