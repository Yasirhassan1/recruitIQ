import uuid

from sqlalchemy import ColumnElement, Select, func, or_, select, update
from sqlalchemy.orm import Session, selectinload

from app.models.application import Application, ApplicationStatus
from app.models.application_score import ApplicationScore
from app.models.job import Job, JobStatus
from app.models.user import User
from app.schemas.application import (
    ApplicantFilters,
    ApplicantSort,
    ApplicationListFilters,
)
from app.schemas.common import PageParams

_APPLICANT_SORT_COLUMNS: dict[ApplicantSort, ColumnElement[object]] = {
    ApplicantSort.NEWEST: Application.created_at.desc(),
    ApplicantSort.OLDEST: Application.created_at.asc(),
    ApplicantSort.NAME: func.lower(User.full_name).asc(),
    ApplicantSort.BEST_MATCH: ApplicationScore.overall.desc().nulls_last(),
}


# Relationships each side's responses need; everything else stays lazy="raise".
_CANDIDATE_VIEW = (selectinload(Application.job), selectinload(Application.resume))
_RECRUITER_VIEW = (
    selectinload(Application.candidate),
    selectinload(Application.resume),
    selectinload(Application.score),
)
# The recruiter's dashboard lists applicants across jobs, so it names the job.
_DASHBOARD_VIEW = (*_RECRUITER_VIEW, selectinload(Application.job))

# Stages where the recruiter has not decided yet.
_AWAITING_REVIEW = (ApplicationStatus.NEW, ApplicationStatus.AI_SCREENED)


def _applicant_search(search: str | None) -> list[ColumnElement[bool]]:
    """Match the candidate's name or email, case-insensitively and literally."""
    if not search:
        return []
    text = search.lower()
    return [
        or_(
            func.lower(User.full_name).contains(text, autoescape=True),
            func.lower(User.email).contains(text, autoescape=True),
        )
    ]


class ApplicationRepository:
    """Database access for applications. Does not commit; the service does."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, application: Application) -> Application:
        self._session.add(application)
        self._session.flush()
        return application

    def ids_for_job(self, job_id: uuid.UUID) -> list[uuid.UUID]:
        statement = select(Application.id).where(Application.job_id == job_id)
        return list(self._session.scalars(statement))

    def ids_for_resume(self, resume_id: uuid.UUID) -> list[uuid.UUID]:
        statement = select(Application.id).where(Application.resume_id == resume_id)
        return list(self._session.scalars(statement))

    def mark_screened_if_new(self, application_id: uuid.UUID) -> bool:
        """Move a NEW application to AI_SCREENED. A single conditional UPDATE,
        so a recruiter's move made meanwhile is never overwritten."""
        result = self._session.execute(
            update(Application)
            .where(
                Application.id == application_id,
                Application.status == ApplicationStatus.NEW,
            )
            .values(status=ApplicationStatus.AI_SCREENED)
        )
        return result.rowcount == 1

    def exists(self, job_id: uuid.UUID, candidate_id: uuid.UUID) -> bool:
        statement = select(Application.id).where(
            Application.job_id == job_id, Application.candidate_id == candidate_id
        )
        return self._session.scalar(statement) is not None

    def get_with_job(self, application_id: uuid.UUID) -> Application | None:
        statement = (
            select(Application)
            .options(*_CANDIDATE_VIEW)
            .where(Application.id == application_id)
        )
        return self._session.scalars(statement).one_or_none()

    def list_for_candidate(
        self,
        candidate_id: uuid.UUID,
        filters: ApplicationListFilters,
        page: PageParams,
    ) -> tuple[list[Application], int]:
        conditions: list[ColumnElement[bool]] = [
            Application.candidate_id == candidate_id
        ]
        if filters.job_id is not None:
            conditions.append(Application.job_id == filters.job_id)
        total = self._session.scalar(
            select(func.count()).select_from(Application).where(*conditions)
        )
        items = self._session.scalars(
            select(Application)
            .options(*_CANDIDATE_VIEW)
            .where(*conditions)
            .order_by(Application.created_at.desc(), Application.id)
            .offset(page.offset)
            .limit(page.page_size)
        ).all()
        return list(items), total or 0

    # --- Recruiter side ---------------------------------------------------------

    def get_for_recruiter(
        self, application_id: uuid.UUID, recruiter_id: uuid.UUID
    ) -> Application | None:
        """The application, only if it belongs to one of the recruiter's jobs."""
        statement = (
            select(Application)
            .join(Job, Job.id == Application.job_id)
            .options(*_RECRUITER_VIEW)
            .where(Application.id == application_id, Job.recruiter_id == recruiter_id)
        )
        return self._session.scalars(statement).one_or_none()

    def list_for_job(
        self, job_id: uuid.UUID, filters: ApplicantFilters, page: PageParams
    ) -> tuple[list[Application], int]:
        conditions = [Application.job_id == job_id, *_applicant_search(filters.search)]
        if filters.status is not None:
            conditions.append(Application.status == filters.status)
        joined = (
            select(Application)
            .join(User, User.id == Application.candidate_id)
            .outerjoin(
                ApplicationScore, ApplicationScore.application_id == Application.id
            )
        )
        total = self._session.scalar(
            select(func.count())
            .select_from(Application)
            .join(User, User.id == Application.candidate_id)
            .where(*conditions)
        )
        items = self._session.scalars(
            joined.options(*_RECRUITER_VIEW)
            .where(*conditions)
            .order_by(
                _APPLICANT_SORT_COLUMNS[filters.sort],
                Application.created_at.desc(),
                Application.id,
            )
            .offset(page.offset)
            .limit(page.page_size)
        ).all()
        return list(items), total or 0

    def count_by_status(
        self, job_id: uuid.UUID, search: str | None
    ) -> dict[ApplicationStatus, int]:
        return self._count_by_status(
            select(Application.status, func.count())
            .join(User, User.id == Application.candidate_id)
            .where(Application.job_id == job_id, *_applicant_search(search))
        )

    def count_by_status_for_recruiter(
        self, recruiter_id: uuid.UUID
    ) -> dict[ApplicationStatus, int]:
        """Applicants per stage across all of the recruiter's jobs."""
        return self._count_by_status(
            select(Application.status, func.count())
            .join(Job, Job.id == Application.job_id)
            .where(Job.recruiter_id == recruiter_id)
        )

    def count_by_status_for_candidate(
        self, candidate_id: uuid.UUID
    ) -> dict[ApplicationStatus, int]:
        return self._count_by_status(
            select(Application.status, func.count()).where(
                Application.candidate_id == candidate_id
            )
        )

    def top_matches_to_review(
        self, recruiter_id: uuid.UUID, limit: int
    ) -> list[Application]:
        """The best-scored applicants still awaiting a decision, on the
        recruiter's open jobs. Unscored applicants are left out."""
        statement = (
            select(Application)
            .join(Job, Job.id == Application.job_id)
            .join(ApplicationScore, ApplicationScore.application_id == Application.id)
            .options(*_DASHBOARD_VIEW)
            .where(
                Job.recruiter_id == recruiter_id,
                Job.status == JobStatus.PUBLISHED,
                Application.status.in_(_AWAITING_REVIEW),
            )
            .order_by(
                ApplicationScore.overall.desc(),
                Application.created_at.desc(),
                Application.id,
            )
            .limit(limit)
        )
        return list(self._session.scalars(statement))

    def recent_for_recruiter(
        self, recruiter_id: uuid.UUID, limit: int
    ) -> list[Application]:
        statement = (
            select(Application)
            .join(Job, Job.id == Application.job_id)
            .options(*_DASHBOARD_VIEW)
            .where(Job.recruiter_id == recruiter_id)
            .order_by(Application.created_at.desc(), Application.id)
            .limit(limit)
        )
        return list(self._session.scalars(statement))

    def _count_by_status(
        self, statement: Select[tuple[ApplicationStatus, int]]
    ) -> dict[ApplicationStatus, int]:
        rows = self._session.execute(statement.group_by(Application.status)).all()
        return {status: count for status, count in rows}
