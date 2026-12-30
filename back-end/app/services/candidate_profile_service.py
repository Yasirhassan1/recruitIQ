import logging

from sqlalchemy.orm import Session

from app.models.candidate_profile import CandidateProfile
from app.models.user import User
from app.repositories.candidate_profile_repository import CandidateProfileRepository
from app.schemas.candidate_profile import (
    CandidateProfileInput,
    CandidateProfileResponse,
)

logger = logging.getLogger(__name__)


class CandidateProfileService:
    """What a candidate tells recruiters about themselves."""

    def __init__(self, session: Session) -> None:
        self._session = session
        self._profiles = CandidateProfileRepository(session)

    def get(self, candidate: User) -> CandidateProfileResponse:
        profile = self._profiles.get(candidate.id)
        if profile is None:
            return CandidateProfileResponse()
        return CandidateProfileResponse.model_validate(profile)

    def replace(
        self, candidate: User, data: CandidateProfileInput
    ) -> CandidateProfileResponse:
        profile = self._profiles.get(candidate.id) or self._profiles.add(
            CandidateProfile(user_id=candidate.id)
        )
        for field, value in data.model_dump().items():
            setattr(profile, field, value)
        self._session.commit()
        self._session.refresh(profile)
        # The values are personal data, so only the fact is logged.
        logger.info("Candidate profile saved", extra={"user_id": str(candidate.id)})
        return CandidateProfileResponse.model_validate(profile)
