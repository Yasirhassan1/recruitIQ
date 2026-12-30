from collections.abc import Mapping
from enum import StrEnum

from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.repositories.job_repository import JobRepository
from app.repositories.resume_repository import ResumeRepository
from app.schemas.application import (
    ApplicationListFilters,
    ApplicationResponse,
    StageCounts,
)
from app.schemas.common import PageParams
from app.schemas.dashboard import (
    CandidateDashboard,
    DashboardApplicant,
    JobCounts,
    RecruiterDashboard,
    ResumeSummary,
)
from app.services.applicant_service import applicant_responses
from app.services.resume_service import MAX_RESUMES_PER_CANDIDATE

# How many applicants or applications each dashboard list shows.
DASHBOARD_LIST_SIZE = 5


class DashboardService:
    """One-request summaries for each role's home page. Read-only."""

    def __init__(self, session: Session) -> None:
        self._applications = ApplicationRepository(session)
        self._jobs = JobRepository(session)
        self._resumes = ResumeRepository(session)
        self._tasks = AiTaskRepository(session)

    def recruiter(self, recruiter: User) -> RecruiterDashboard:
        job_counts = self._jobs.count_by_status(recruiter.id)
        stage_counts = self._applications.count_by_status_for_recruiter(recruiter.id)
        return RecruiterDashboard(
            jobs=JobCounts(**_by_name(job_counts)),
            pipeline=StageCounts(**_by_name(stage_counts)),
            top_matches=applicant_responses(
                self._tasks,
                self._applications.top_matches_to_review(
                    recruiter.id, DASHBOARD_LIST_SIZE
                ),
                DashboardApplicant,
            ),
            recent_applicants=applicant_responses(
                self._tasks,
                self._applications.recent_for_recruiter(
                    recruiter.id, DASHBOARD_LIST_SIZE
                ),
                DashboardApplicant,
            ),
        )

    def candidate(self, candidate: User) -> CandidateDashboard:
        stage_counts = self._applications.count_by_status_for_candidate(candidate.id)
        recent, _ = self._applications.list_for_candidate(
            candidate.id,
            ApplicationListFilters(),
            PageParams(page=1, page_size=DASHBOARD_LIST_SIZE),
        )
        return CandidateDashboard(
            applications=StageCounts(**_by_name(stage_counts)),
            recent_applications=[
                ApplicationResponse.model_validate(application)
                for application in recent
            ],
            resumes=ResumeSummary(
                count=self._resumes.count_for_candidate(candidate.id),
                limit=MAX_RESUMES_PER_CANDIDATE,
            ),
        )


def _by_name(counts: Mapping[StrEnum, int]) -> dict[str, int]:
    return {status.value: count for status, count in counts.items()}
