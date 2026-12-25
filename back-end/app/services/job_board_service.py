import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.repositories.job_repository import JobRepository
from app.schemas.common import Page, PageParams
from app.schemas.job import PublishedJobFilters, PublishedJobResponse
from app.services.job_service import JOB_NOT_FOUND_MESSAGE


class JobBoardService:
    """What candidates can discover: published jobs only."""

    def __init__(self, session: Session) -> None:
        self._jobs = JobRepository(session)

    def search(
        self, filters: PublishedJobFilters, page: PageParams
    ) -> Page[PublishedJobResponse]:
        jobs, total = self._jobs.list_published(filters, page)
        return Page[PublishedJobResponse](
            items=[PublishedJobResponse.model_validate(job) for job in jobs],
            total=total,
            page=page.page,
            page_size=page.page_size,
        )

    def get(self, job_id: uuid.UUID) -> PublishedJobResponse:
        # Drafts and closed jobs look exactly like unknown IDs, so candidates
        # cannot learn that an unpublished posting exists.
        job = self._jobs.get_published(job_id)
        if job is None:
            raise NotFoundError(JOB_NOT_FOUND_MESSAGE)
        return PublishedJobResponse.model_validate(job)
