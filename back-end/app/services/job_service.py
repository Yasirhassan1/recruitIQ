import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.ai_task import AiTaskKind
from app.models.job import Job, JobStatus
from app.models.user import User
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.application_repository import ApplicationRepository
from app.repositories.job_repository import JobRepository
from app.schemas.common import Page, PageParams
from app.schemas.job import JobInput, JobListFilters, JobResponse

logger = logging.getLogger(__name__)

JOB_NOT_FOUND_MESSAGE = "Job not found"

# Which statuses each action may start from. Publishing a closed job reopens it.
_PUBLISHABLE_FROM = {JobStatus.DRAFT, JobStatus.CLOSED}
_CLOSABLE_FROM = {JobStatus.PUBLISHED}
# The job fields AI scoring reads. Changing one re-scores every application.
SCORING_FIELDS = (
    "title",
    "description",
    "required_skills",
    "min_experience_years",
    "required_education",
)


def _scoring_inputs(job: Job) -> tuple[object, ...]:
    return tuple(getattr(job, field) for field in SCORING_FIELDS)


class JobService:
    """A recruiter's management of their own job postings."""

    def __init__(self, session: Session) -> None:
        self._session = session
        self._jobs = JobRepository(session)
        self._applications = ApplicationRepository(session)
        self._tasks = AiTaskRepository(session)

    def create(self, recruiter: User, data: JobInput) -> Job:
        job = self._jobs.add(Job(recruiter_id=recruiter.id, **data.model_dump()))
        self._commit(job)
        logger.info("Job created", extra={"job_id": str(job.id)})
        return job

    def list_jobs(
        self, recruiter: User, filters: JobListFilters, page: PageParams
    ) -> Page[JobResponse]:
        jobs, total = self._jobs.list_for_recruiter(recruiter.id, filters, page)
        return Page[JobResponse](
            items=[JobResponse.model_validate(job) for job in jobs],
            total=total,
            page=page.page,
            page_size=page.page_size,
        )

    def get(self, recruiter: User, job_id: uuid.UUID) -> Job:
        # Another recruiter's job is reported as missing, not forbidden, so job
        # IDs cannot be probed for existence.
        job = self._jobs.get_for_recruiter(job_id, recruiter.id)
        if job is None:
            raise NotFoundError(JOB_NOT_FOUND_MESSAGE)
        return job

    def replace(self, recruiter: User, job_id: uuid.UUID, data: JobInput) -> Job:
        job = self.get(recruiter, job_id)
        before = _scoring_inputs(job)
        for field, value in data.model_dump().items():
            setattr(job, field, value)
        if _scoring_inputs(job) != before:
            self._tasks.enqueue(
                AiTaskKind.SCORE_APPLICATION, self._applications.ids_for_job(job.id)
            )
        self._commit(job)
        return job

    def publish(self, recruiter: User, job_id: uuid.UUID) -> Job:
        job = self.get(recruiter, job_id)
        self._require_status(job, _PUBLISHABLE_FROM, "published")
        job.status = JobStatus.PUBLISHED
        job.published_at = datetime.now(UTC)
        job.closed_at = None
        self._commit(job)
        logger.info("Job published", extra={"job_id": str(job.id)})
        return job

    def close(self, recruiter: User, job_id: uuid.UUID) -> Job:
        job = self.get(recruiter, job_id)
        self._require_status(job, _CLOSABLE_FROM, "closed")
        job.status = JobStatus.CLOSED
        job.closed_at = datetime.now(UTC)
        self._commit(job)
        logger.info("Job closed", extra={"job_id": str(job.id)})
        return job

    @staticmethod
    def _require_status(job: Job, allowed: set[JobStatus], action: str) -> None:
        if job.status not in allowed:
            raise ConflictError(f"A {job.status.value} job cannot be {action}")

    def _commit(self, job: Job) -> None:
        self._session.commit()
        self._session.refresh(job)
