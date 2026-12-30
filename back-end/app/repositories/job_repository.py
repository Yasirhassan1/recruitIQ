import uuid

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from app.models.job import Job, JobStatus
from app.schemas.common import PageParams
from app.schemas.job import (
    JobListFilters,
    JobSort,
    PublishedJobFilters,
    PublishedJobSort,
)

_SORT_COLUMNS: dict[JobSort, ColumnElement[object]] = {
    JobSort.NEWEST: Job.created_at.desc(),
    JobSort.OLDEST: Job.created_at.asc(),
    JobSort.RECENTLY_UPDATED: Job.updated_at.desc(),
    JobSort.TITLE_ASC: func.lower(Job.title).asc(),
    JobSort.TITLE_DESC: func.lower(Job.title).desc(),
}


_PUBLISHED_SORT_COLUMNS: dict[PublishedJobSort, ColumnElement[object]] = {
    PublishedJobSort.NEWEST: Job.published_at.desc(),
    PublishedJobSort.TITLE_ASC: func.lower(Job.title).asc(),
}


def _contains(column: ColumnElement[str], text: str) -> ColumnElement[bool]:
    """Case-insensitive substring match. autoescape: "50%" matches literally."""
    return func.lower(column).contains(text.lower(), autoescape=True)


class JobRepository:
    """Database access for jobs. Does not commit; the service owns the transaction."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, job: Job) -> Job:
        self._session.add(job)
        self._session.flush()
        return job

    def get_for_recruiter(
        self, job_id: uuid.UUID, recruiter_id: uuid.UUID
    ) -> Job | None:
        statement = select(Job).where(
            Job.id == job_id, Job.recruiter_id == recruiter_id
        )
        return self._session.scalars(statement).one_or_none()

    def list_for_recruiter(
        self,
        recruiter_id: uuid.UUID,
        filters: JobListFilters,
        page: PageParams,
    ) -> tuple[list[Job], int]:
        conditions: list[ColumnElement[bool]] = [Job.recruiter_id == recruiter_id]
        if filters.status is not None:
            conditions.append(Job.status == filters.status)
        if filters.search:
            conditions.append(_contains(Job.title, filters.search))
        return self._page(conditions, _SORT_COLUMNS[filters.sort], page)

    def count_by_status(self, recruiter_id: uuid.UUID) -> dict[JobStatus, int]:
        rows = self._session.execute(
            select(Job.status, func.count())
            .where(Job.recruiter_id == recruiter_id)
            .group_by(Job.status)
        ).all()
        return {status: count for status, count in rows}

    def get_published(self, job_id: uuid.UUID) -> Job | None:
        statement = select(Job).where(
            Job.id == job_id, Job.status == JobStatus.PUBLISHED
        )
        return self._session.scalars(statement).one_or_none()

    def list_published(
        self, filters: PublishedJobFilters, page: PageParams
    ) -> tuple[list[Job], int]:
        conditions: list[ColumnElement[bool]] = [Job.status == JobStatus.PUBLISHED]
        if filters.search:
            conditions.append(
                or_(
                    _contains(Job.title, filters.search),
                    _contains(Job.description, filters.search),
                )
            )
        if filters.employment_type is not None:
            conditions.append(Job.employment_type == filters.employment_type)
        if filters.workplace_type is not None:
            conditions.append(Job.workplace_type == filters.workplace_type)
        return self._page(conditions, _PUBLISHED_SORT_COLUMNS[filters.sort], page)

    def _page(
        self,
        conditions: list[ColumnElement[bool]],
        order: ColumnElement[object],
        page: PageParams,
    ) -> tuple[list[Job], int]:
        """One page of matching jobs plus the total count. Job.id breaks ties so
        rows with equal sort values cannot repeat or vanish between pages."""
        total = self._session.scalar(
            select(func.count()).select_from(Job).where(*conditions)
        )
        items = self._session.scalars(
            select(Job)
            .where(*conditions)
            .order_by(order, Job.id)
            .offset(page.offset)
            .limit(page.page_size)
        ).all()
        return list(items), total or 0
