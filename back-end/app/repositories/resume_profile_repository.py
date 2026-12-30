import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.resume import Resume
from app.models.resume_profile import ResumeProfile


class ResumeProfileRepository:
    """Database access for parsed resume profiles. Does not commit."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_for_resume(self, resume_id: uuid.UUID) -> ResumeProfile | None:
        statement = select(ResumeProfile).where(ResumeProfile.resume_id == resume_id)
        return self._session.scalars(statement).one_or_none()

    def save(self, profile: ResumeProfile) -> ResumeProfile:
        self._session.add(profile)
        self._session.flush()
        return profile

    def resume_ids_without_profile(self) -> list[uuid.UUID]:
        statement = (
            select(Resume.id)
            .outerjoin(ResumeProfile, ResumeProfile.resume_id == Resume.id)
            .where(ResumeProfile.id.is_(None))
        )
        return list(self._session.scalars(statement))
