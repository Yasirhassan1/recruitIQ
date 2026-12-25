import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.resume import Resume


class ResumeRepository:
    """Database access for resumes. Does not commit; the service does."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, resume: Resume) -> Resume:
        self._session.add(resume)
        self._session.flush()
        return resume

    def get_for_candidate(
        self, resume_id: uuid.UUID, candidate_id: uuid.UUID
    ) -> Resume | None:
        statement = select(Resume).where(
            Resume.id == resume_id, Resume.candidate_id == candidate_id
        )
        return self._session.scalars(statement).one_or_none()

    def list_for_candidate(self, candidate_id: uuid.UUID) -> list[Resume]:
        statement = (
            select(Resume)
            .where(Resume.candidate_id == candidate_id)
            .order_by(Resume.created_at.desc(), Resume.id)
        )
        return list(self._session.scalars(statement).all())

    def count_for_candidate(self, candidate_id: uuid.UUID) -> int:
        statement = select(func.count()).where(Resume.candidate_id == candidate_id)
        return self._session.scalar(statement) or 0

    def is_attached_to_application(self, resume_id: uuid.UUID) -> bool:
        statement = select(Application.id).where(Application.resume_id == resume_id)
        return self._session.scalars(statement.limit(1)).first() is not None

    def delete(self, resume: Resume) -> None:
        self._session.execute(delete(Resume).where(Resume.id == resume.id))
