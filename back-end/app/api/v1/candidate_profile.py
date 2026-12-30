from fastapi import APIRouter

from app.api.deps import CandidateDep, CandidateProfileServiceDep
from app.schemas.candidate_profile import (
    CandidateProfileInput,
    CandidateProfileResponse,
)

router = APIRouter(prefix="/candidate/profile", tags=["candidate profile"])


@router.get(
    "",
    response_model=CandidateProfileResponse,
    summary="Get the signed-in candidate's profile",
    description="Every field is null until the candidate fills it in.",
)
def get_profile(
    candidate: CandidateDep, profiles: CandidateProfileServiceDep
) -> CandidateProfileResponse:
    return profiles.get(candidate)


@router.put(
    "",
    response_model=CandidateProfileResponse,
    summary="Replace the signed-in candidate's profile",
    description=(
        "Recruiters see it alongside applications to their jobs. A field left "
        "out or blank is cleared."
    ),
)
def replace_profile(
    payload: CandidateProfileInput,
    candidate: CandidateDep,
    profiles: CandidateProfileServiceDep,
) -> CandidateProfileResponse:
    return profiles.replace(candidate, payload)
