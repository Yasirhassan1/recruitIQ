import logging

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.ai_task import AiTaskKind
from app.models.application import Application
from app.models.user import User
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.repositories.job_repository import JobRepository
from app.repositories.resume_repository import ResumeRepository
from app.schemas.application import (
    ApplicationCreate,
    ApplicationListFilters,
    ApplicationResponse,
)
from app.schemas.common import Page, PageParams
from app.services.job_service import JOB_NOT_FOUND_MESSAGE
from app.services.resume_service import ResumeNotFoundError

logger = logging.getLogger(__name__)

ALREADY_APPLIED_MESSAGE = "You have already applied to this job"


class ApplicationService:
    """A candidate's applications: applying to jobs and tracking them."""

    def __init__(self, session: Session) -> None:
        self._session = session
        self._applications = ApplicationRepository(session)
        self._jobs = JobRepository(session)
        self._resumes = ResumeRepository(session)
        self._tasks = AiTaskRepository(session)

    def apply(self, candidate: User, data: ApplicationCreate) -> ApplicationResponse:
        # Only published jobs accept applications. Drafts and closed jobs are
        # reported as missing, as on the job board.
        if self._jobs.get_published(data.job_id) is None:
            raise NotFoundError(JOB_NOT_FOUND_MESSAGE)
        # Only the candidate's own resumes; anyone else's is reported as missing.
        if self._resumes.get_for_candidate(data.resume_id, candidate.id) is None:
            raise ResumeNotFoundError
        if self._applications.exists(data.job_id, candidate.id):
            raise ConflictError(ALREADY_APPLIED_MESSAGE)

        try:
            # add() flushes the insert, so a duplicate can fail there or at commit.
            application = self._applications.add(
                Application(
                    job_id=data.job_id,
                    candidate_id=candidate.id,
                    resume_id=data.resume_id,
                )
            )
            self._tasks.enqueue(AiTaskKind.SCORE_APPLICATION, [application.id])
            self._session.commit()
        except IntegrityError as exc:
            # A double submit can pass the check above; the unique constraint decides.
            self._session.rollback()
            raise ConflictError(ALREADY_APPLIED_MESSAGE) from exc

        logger.info(
            "Application submitted",
            extra={"application_id": str(application.id), "job_id": str(data.job_id)},
        )
        saved = self._applications.get_with_job(application.id)
        return ApplicationResponse.model_validate(saved)

    def list_mine(
        self,
        candidate: User,
        filters: ApplicationListFilters,
        page: PageParams,
    ) -> Page[ApplicationResponse]:
        applications, total = self._applications.list_for_candidate(
            candidate.id, filters, page
        )
        return Page[ApplicationResponse](
            items=[ApplicationResponse.model_validate(a) for a in applications],
            total=total,
            page=page.page,
            page_size=page.page_size,
        )
