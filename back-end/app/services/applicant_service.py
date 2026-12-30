import logging
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.ai_task import AiTaskKind
from app.models.application import MANUAL_TRANSITIONS, Application, ApplicationStatus
from app.models.user import User
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.repositories.candidate_profile_repository import (
    CandidateProfileRepository,
)
from app.repositories.job_repository import JobRepository
from app.repositories.resume_profile_repository import ResumeProfileRepository
from app.schemas.application import ApplicantFilters, ApplicantResponse, StageCounts
from app.schemas.candidate_profile import CandidateProfileResponse
from app.schemas.common import Page, PageParams
from app.schemas.resume import DownloadLinkResponse
from app.schemas.screening import (
    ApplicantScreening,
    ApplicationScoreResponse,
    ResumeProfileResponse,
    ScreeningState,
)
from app.services.job_service import JOB_NOT_FOUND_MESSAGE
from app.services.resume_service import resume_download_link
from app.storage import FileStorage

logger = logging.getLogger(__name__)

APPLICATION_NOT_FOUND_MESSAGE = "Application not found"


class ApplicantService:
    """A recruiter's view of the people who applied to their jobs, and the
    pipeline stage of each."""

    def __init__(self, session: Session, storage: FileStorage) -> None:
        self._session = session
        self._storage = storage
        self._applications = ApplicationRepository(session)
        self._jobs = JobRepository(session)
        self._profiles = ResumeProfileRepository(session)
        self._candidate_profiles = CandidateProfileRepository(session)
        self._tasks = AiTaskRepository(session)

    def list_applicants(
        self,
        recruiter: User,
        job_id: uuid.UUID,
        filters: ApplicantFilters,
        page: PageParams,
    ) -> Page[ApplicantResponse]:
        self._require_own_job(recruiter, job_id)
        applications, total = self._applications.list_for_job(job_id, filters, page)
        return Page[ApplicantResponse](
            items=applicant_responses(self._tasks, applications),
            total=total,
            page=page.page,
            page_size=page.page_size,
        )

    def stage_counts(
        self, recruiter: User, job_id: uuid.UUID, search: str | None
    ) -> StageCounts:
        self._require_own_job(recruiter, job_id)
        counts = self._applications.count_by_status(job_id, search)
        return StageCounts(**{status.value: n for status, n in counts.items()})

    def move(
        self,
        recruiter: User,
        application_id: uuid.UUID,
        target: ApplicationStatus,
    ) -> ApplicantResponse:
        application = self._get_own_application(recruiter, application_id)
        if target not in MANUAL_TRANSITIONS[application.status]:
            raise ConflictError(
                f"A {_stage_name(application.status)} application cannot be "
                f"moved to {_stage_name(target)}"
            )
        previous = application.status
        application.status = target
        self._session.commit()
        self._session.refresh(application)
        logger.info(
            "Application stage changed",
            extra={
                "application_id": str(application.id),
                "from_status": previous.value,
                "to_status": target.value,
            },
        )
        (response,) = applicant_responses(self._tasks, [application])
        return response

    def screening(
        self, recruiter: User, application_id: uuid.UUID
    ) -> ApplicantScreening:
        """The applicant's score, its explanation, and what was extracted from
        their resume."""
        application = self._get_own_application(recruiter, application_id)
        profile = (
            self._profiles.get_for_resume(application.resume_id)
            if application.resume_id is not None
            else None
        )
        return ApplicantScreening(
            state=screening_states(self._tasks, [application])[application.id],
            score=(
                ApplicationScoreResponse.model_validate(application.score)
                if application.score is not None
                else None
            ),
            profile=(
                ResumeProfileResponse.model_validate(profile)
                if profile is not None
                else None
            ),
            candidate_profile=self._candidate_profile(application),
        )

    def _candidate_profile(self, application: Application) -> CandidateProfileResponse:
        profile = self._candidate_profiles.get(application.candidate_id)
        if profile is None:
            return CandidateProfileResponse()
        return CandidateProfileResponse.model_validate(profile)

    def resume_download_link(
        self, recruiter: User, application_id: uuid.UUID
    ) -> DownloadLinkResponse:
        application = self._get_own_application(recruiter, application_id)
        if application.resume is None:
            raise NotFoundError("This applicant has no resume")
        return resume_download_link(self._storage, application.resume)

    def _require_own_job(self, recruiter: User, job_id: uuid.UUID) -> None:
        # Another recruiter's job is reported as missing, as everywhere else.
        if self._jobs.get_for_recruiter(job_id, recruiter.id) is None:
            raise NotFoundError(JOB_NOT_FOUND_MESSAGE)

    def _get_own_application(
        self, recruiter: User, application_id: uuid.UUID
    ) -> Application:
        application = self._applications.get_for_recruiter(application_id, recruiter.id)
        if application is None:
            raise NotFoundError(APPLICATION_NOT_FOUND_MESSAGE)
        return application


def screening_states(
    tasks: AiTaskRepository, applications: list[Application]
) -> dict[uuid.UUID, ScreeningState]:
    """Where each application's AI screening stands, for its match badge."""
    waiting = [
        a.id for a in applications if a.score is None and a.resume_id is not None
    ]
    failed = tasks.failed_targets(AiTaskKind.SCORE_APPLICATION, waiting)

    def state(application: Application) -> ScreeningState:
        if application.score is not None:
            return ScreeningState.COMPLETE
        if application.resume_id is None:
            return ScreeningState.UNAVAILABLE
        if application.id in failed:
            return ScreeningState.FAILED
        return ScreeningState.IN_PROGRESS

    return {application.id: state(application) for application in applications}


def applicant_responses[R: ApplicantResponse](
    tasks: AiTaskRepository,
    applications: list[Application],
    response_type: type[R] = ApplicantResponse,
) -> list[R]:
    """Applications as the recruiter sees them, with match score and screening
    state. The applications must be loaded with their score."""
    states = screening_states(tasks, applications)
    return [
        response_type.model_validate(application).model_copy(
            update={
                "match_score": application.score.overall if application.score else None,
                "screening": states[application.id],
            }
        )
        for application in applications
    ]


def _stage_name(status: ApplicationStatus) -> str:
    return status.value.replace("_", "-")
