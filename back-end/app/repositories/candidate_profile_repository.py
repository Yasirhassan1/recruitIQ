import uuid

from sqlalchemy.orm import Session

from app.models.candidate_profile import CandidateProfile


class CandidateProfileRepository:
    """Database access for candidate profiles. Does not commit."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, user_id: uuid.UUID) -> CandidateProfile | None:
        return self._session.get(CandidateProfile, user_id)

    def add(self, profile: CandidateProfile) -> CandidateProfile:
        self._session.add(profile)
        self._session.flush()
        return profile
