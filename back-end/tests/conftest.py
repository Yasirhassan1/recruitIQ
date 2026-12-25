import os
import uuid

# Must be set before `app.main` is imported: it builds the app at import time.
# Assigned (not setdefault) so a developer's real credentials are never used by tests.
TEST_DATABASE_URL = "sqlite+pysqlite:///:memory:"
TEST_JWT_SECRET = "test-only-secret-key-with-at-least-32-characters"
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["JWT_SECRET_KEY"] = TEST_JWT_SECRET
TEST_SUPABASE_URL = "https://storage.test"
TEST_SUPABASE_KEY = "test-only-service-key"
os.environ["SUPABASE_URL"] = TEST_SUPABASE_URL
os.environ["SUPABASE_SERVICE_KEY"] = TEST_SUPABASE_KEY

from collections.abc import Callable, Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.api.deps import get_file_storage
from app.core.config import Settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.application import Application, ApplicationStatus
from app.models.job import EmploymentType, Job, JobStatus, WorkplaceType
from app.models.resume import Resume
from app.models.user import User, UserRole
from app.services.resume_text import detect_format, extract_text
from tests.documents import make_pdf
from tests.fakes import InMemoryStorage

TEST_ALLOWED_ORIGIN = "http://allowed.test"
DEFAULT_PASSWORD = "Str0ngPassw0rd"

UserFactory = Callable[..., User]


@pytest.fixture
def test_settings() -> Settings:
    """Settings isolated from the developer's `.env`."""
    return Settings(
        _env_file=None,
        database_url=TEST_DATABASE_URL,
        jwt_secret_key=TEST_JWT_SECRET,
        supabase_url=TEST_SUPABASE_URL,
        supabase_service_key=TEST_SUPABASE_KEY,
        cors_origins=[TEST_ALLOWED_ORIGIN],
    )


@pytest.fixture
def engine() -> Iterator[Engine]:
    # StaticPool shares the single in-memory database across sessions.
    test_engine = create_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(test_engine)
    yield test_engine
    test_engine.dispose()


@pytest.fixture
def session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture
def db_session(session_factory: sessionmaker[Session]) -> Iterator[Session]:
    session = session_factory()
    yield session
    session.close()


@pytest.fixture
def storage() -> InMemoryStorage:
    return InMemoryStorage()


@pytest.fixture
def app(
    test_settings: Settings,
    session_factory: sessionmaker[Session],
    storage: InMemoryStorage,
) -> FastAPI:
    application = create_app(test_settings)

    def override_get_db() -> Iterator[Session]:
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    application.dependency_overrides[get_db] = override_get_db
    application.dependency_overrides[get_file_storage] = lambda: storage
    return application


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def user_factory(db_session: Session) -> UserFactory:
    """Insert a user directly, bypassing the API."""

    def create(
        *,
        email: str = "jane@example.com",
        password: str = DEFAULT_PASSWORD,
        full_name: str = "Jane Doe",
        role: UserRole = UserRole.CANDIDATE,
        is_active: bool = True,
    ) -> User:
        user = User(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            role=role,
            is_active=is_active,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
        return user

    return create


JobFactory = Callable[..., Job]
ApplicationFactory = Callable[..., Application]

VALID_DESCRIPTION = (
    "Build and maintain our React front end, working closely with design and API teams."
)


@pytest.fixture
def job_factory(db_session: Session) -> JobFactory:
    """Insert a job directly, bypassing the API."""

    def create(
        recruiter: User,
        *,
        title: str = "Frontend Engineer",
        status: JobStatus = JobStatus.DRAFT,
        **overrides: object,
    ) -> Job:
        values: dict[str, object] = {
            "description": VALID_DESCRIPTION,
            "employment_type": EmploymentType.FULL_TIME,
            "workplace_type": WorkplaceType.REMOTE,
            "required_skills": ["React", "TypeScript"],
            **overrides,
        }
        job = Job(recruiter_id=recruiter.id, title=title, status=status, **values)
        db_session.add(job)
        db_session.commit()
        db_session.refresh(job)
        return job

    return create


@pytest.fixture
def application_factory(db_session: Session) -> ApplicationFactory:
    """Insert an application directly, bypassing the API."""

    def create(
        job: Job,
        candidate: User,
        *,
        status: ApplicationStatus = ApplicationStatus.NEW,
        **overrides: object,
    ) -> Application:
        application = Application(
            job_id=job.id, candidate_id=candidate.id, status=status, **overrides
        )
        db_session.add(application)
        db_session.commit()
        db_session.refresh(application)
        return application

    return create


ResumeFactory = Callable[..., Resume]


@pytest.fixture
def resume_factory(db_session: Session, storage: InMemoryStorage) -> ResumeFactory:
    """Insert a resume directly, with its file in the fake storage."""

    def create(
        candidate: User,
        *,
        file_name: str = "cara-khan-resume.pdf",
        content: bytes | None = None,
        **overrides: object,
    ) -> Resume:
        data = content if content is not None else make_pdf()
        file_format = detect_format(data)
        storage_path = str(
            overrides.pop(
                "storage_path", f"{candidate.id}/{uuid.uuid4()}.{file_format.value}"
            )
        )
        resume = Resume(
            candidate_id=candidate.id,
            file_name=file_name,
            file_format=file_format,
            size_bytes=len(data),
            storage_path=storage_path,
            extracted_text=extract_text(data, file_format),
            **overrides,
        )
        storage.files[resume.storage_path] = data
        db_session.add(resume)
        db_session.commit()
        db_session.refresh(resume)
        return resume

    return create
