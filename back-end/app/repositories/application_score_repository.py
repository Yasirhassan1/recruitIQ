import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.application_score import ApplicationScore
from app.models.resume_profile import ResumeProfile


class ApplicationScoreRepository:
    """Database access for application scores. Does not commit."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_for_application(self, application_id: uuid.UUID) -> ApplicationScore | None:
        statement = select(ApplicationScore).where(
            ApplicationScore.application_id == application_id
        )
        return self._session.scalars(statement).one_or_none()

    def save(self, score: ApplicationScore) -> ApplicationScore:
        self._session.add(score)
        self._session.flush()
        return score

    def unscored_ids_with_profile(self) -> list[uuid.UUID]:
        """Applications whose resume is parsed but which have no score yet."""
        statement = (
            select(Application.id)
            .join(ResumeProfile, ResumeProfile.resume_id == Application.resume_id)
            .outerjoin(
                ApplicationScore, ApplicationScore.application_id == Application.id
            )
            .where(ApplicationScore.id.is_(None))
        )
        return list(self._session.scalars(statement))
