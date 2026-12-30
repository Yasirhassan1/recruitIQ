from fastapi import APIRouter

from app.api.deps import CandidateDep, DashboardServiceDep, RecruiterDep
from app.schemas.dashboard import CandidateDashboard, RecruiterDashboard

router = APIRouter(tags=["dashboard"])


@router.get(
    "/recruiter/dashboard",
    response_model=RecruiterDashboard,
    summary="Summarise the signed-in recruiter's jobs and pipeline",
)
def get_recruiter_dashboard(
    recruiter: RecruiterDep, dashboard: DashboardServiceDep
) -> RecruiterDashboard:
    return dashboard.recruiter(recruiter)


@router.get(
    "/candidate/dashboard",
    response_model=CandidateDashboard,
    summary="Summarise the signed-in candidate's applications and resumes",
)
def get_candidate_dashboard(
    candidate: CandidateDep, dashboard: DashboardServiceDep
) -> CandidateDashboard:
    return dashboard.candidate(candidate)
