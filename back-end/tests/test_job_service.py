import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.job import JobStatus
from app.models.user import User, UserRole
from app.schemas.common import PageParams
from app.schemas.job import JobInput, JobListFilters, JobSort
from app.services.job_service import JobService
from tests.conftest import VALID_DESCRIPTION, JobFactory, UserFactory

FIRST_PAGE = PageParams(page=1, page_size=20)


@pytest.fixture
def service(db_session: Session) -> JobService:
    return JobService(db_session)


@pytest.fixture
def recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="rita@example.com", role=UserRole.RECRUITER)


@pytest.fixture
def other_recruiter(user_factory: UserFactory) -> User:
    return user_factory(email="otto@example.com", role=UserRole.RECRUITER)


def _input(**overrides: object) -> JobInput:
    return JobInput.model_validate(
        {
            "title": "Backend Engineer",
            "description": VALID_DESCRIPTION,
            "employment_type": "full_time",
            "workplace_type": "remote",
            "required_skills": ["Python", "FastAPI"],
            "min_experience_years": 3,
            **overrides,
        }
    )


def _titles(service: JobService, recruiter: User, **filters: object) -> list[str]:
    page = service.list_jobs(recruiter, JobListFilters(**filters), FIRST_PAGE)
    return [job.title for job in page.items]


class TestCreate:
    def test_new_job_is_a_draft_owned_by_the_recruiter(
        self, service: JobService, recruiter: User
    ) -> None:
        job = service.create(recruiter, _input())

        assert job.recruiter_id == recruiter.id
        assert job.status is JobStatus.DRAFT
        assert job.required_skills == ["Python", "FastAPI"]
        assert job.published_at is None
        assert job.created_at is not None


class TestGet:
    def test_owner_can_get_job(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job = job_factory(recruiter)

        assert service.get(recruiter, job.id).id == job.id

    def test_other_recruiters_job_is_not_found(
        self,
        service: JobService,
        recruiter: User,
        other_recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(other_recruiter)

        with pytest.raises(NotFoundError):
            service.get(recruiter, job.id)

    def test_unknown_job_is_not_found(
        self, service: JobService, recruiter: User
    ) -> None:
        with pytest.raises(NotFoundError):
            service.get(recruiter, uuid.uuid4())


class TestReplace:
    def test_replaces_all_fields(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job = job_factory(recruiter, location="Skardu", min_experience_years=5)

        updated = service.replace(
            recruiter, job.id, _input(title="Senior Backend Engineer")
        )

        assert updated.title == "Senior Backend Engineer"
        assert updated.location is None
        assert updated.min_experience_years == 3
        assert updated.status is JobStatus.DRAFT

    def test_cannot_replace_another_recruiters_job(
        self,
        service: JobService,
        recruiter: User,
        other_recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job = job_factory(other_recruiter, title="Untouched")

        with pytest.raises(NotFoundError):
            service.replace(recruiter, job.id, _input())

        assert service.get(other_recruiter, job.id).title == "Untouched"


class TestLifecycle:
    def test_publish_draft(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job = job_factory(recruiter)

        published = service.publish(recruiter, job.id)

        assert published.status is JobStatus.PUBLISHED
        assert published.published_at is not None
        assert published.closed_at is None

    def test_close_published(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job = job_factory(recruiter, status=JobStatus.PUBLISHED)

        closed = service.close(recruiter, job.id)

        assert closed.status is JobStatus.CLOSED
        assert closed.closed_at is not None

    def test_reopen_closed_job_clears_closed_at(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job = job_factory(recruiter)
        service.publish(recruiter, job.id)
        service.close(recruiter, job.id)

        reopened = service.publish(recruiter, job.id)

        assert reopened.status is JobStatus.PUBLISHED
        assert reopened.closed_at is None

    @pytest.mark.parametrize(
        ("status", "action"),
        [
            (JobStatus.PUBLISHED, "publish"),
            (JobStatus.DRAFT, "close"),
            (JobStatus.CLOSED, "close"),
        ],
    )
    def test_invalid_transitions_conflict(
        self,
        service: JobService,
        recruiter: User,
        job_factory: JobFactory,
        status: JobStatus,
        action: str,
    ) -> None:
        job = job_factory(recruiter, status=status)

        with pytest.raises(ConflictError, match=f"A {status.value} job cannot be"):
            getattr(service, action)(recruiter, job.id)

        assert service.get(recruiter, job.id).status is status

    @pytest.mark.parametrize("action", ["publish", "close"])
    def test_cannot_change_another_recruiters_job(
        self,
        service: JobService,
        recruiter: User,
        other_recruiter: User,
        job_factory: JobFactory,
        action: str,
    ) -> None:
        job = job_factory(other_recruiter, status=JobStatus.PUBLISHED)

        with pytest.raises(NotFoundError):
            getattr(service, action)(recruiter, job.id)


class TestList:
    def test_lists_only_own_jobs(
        self,
        service: JobService,
        recruiter: User,
        other_recruiter: User,
        job_factory: JobFactory,
    ) -> None:
        job_factory(recruiter, title="Mine")
        job_factory(other_recruiter, title="Theirs")

        assert _titles(service, recruiter) == ["Mine"]

    def test_filters_by_status(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job_factory(recruiter, title="Draft job")
        job_factory(recruiter, title="Live job", status=JobStatus.PUBLISHED)

        assert _titles(service, recruiter, status=JobStatus.PUBLISHED) == ["Live job"]

    def test_search_is_case_insensitive_and_literal(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job_factory(recruiter, title="React Developer")
        job_factory(recruiter, title="Data Scientist")
        job_factory(recruiter, title="Growth 100% Remote")

        assert _titles(service, recruiter, search="REACT") == ["React Developer"]
        assert _titles(service, recruiter, search="100%") == ["Growth 100% Remote"]
        assert _titles(service, recruiter, search="_") == []

    @pytest.mark.parametrize(
        ("sort", "expected"),
        [
            (JobSort.TITLE_ASC, ["alpha", "Bravo", "charlie"]),
            (JobSort.TITLE_DESC, ["charlie", "Bravo", "alpha"]),
            (JobSort.OLDEST, ["Bravo", "alpha", "charlie"]),
        ],
    )
    def test_sorting(
        self,
        service: JobService,
        recruiter: User,
        job_factory: JobFactory,
        sort: JobSort,
        expected: list[str],
    ) -> None:
        start = datetime(2026, 1, 1, tzinfo=UTC)
        for offset, title in enumerate(["Bravo", "alpha", "charlie"]):
            job_factory(
                recruiter, title=title, created_at=start + timedelta(days=offset)
            )

        assert _titles(service, recruiter, sort=sort) == expected

    def test_pagination(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        for index in range(5):
            job_factory(recruiter, title=f"Job {index}")

        page = service.list_jobs(
            recruiter,
            JobListFilters(sort=JobSort.TITLE_ASC),
            PageParams(page=2, page_size=2),
        )

        assert page.total == 5
        assert page.page == 2
        assert page.page_size == 2
        assert [job.title for job in page.items] == ["Job 2", "Job 3"]

    def test_page_past_the_end_is_empty_with_total(
        self, service: JobService, recruiter: User, job_factory: JobFactory
    ) -> None:
        job_factory(recruiter)

        page = service.list_jobs(
            recruiter, JobListFilters(), PageParams(page=9, page_size=20)
        )

        assert page.items == []
        assert page.total == 1
