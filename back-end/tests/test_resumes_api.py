import logging
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.job import JobStatus
from app.models.resume import Resume, ResumeFormat
from app.models.user import User, UserRole
from app.repositories.resume_repository import ResumeRepository
from app.services.resume_service import (
    MAX_RESUME_BYTES,
    MAX_RESUMES_PER_CANDIDATE,
    sanitize_file_name,
)
from tests.conftest import (
    ApplicationFactory,
    JobFactory,
    ResumeFactory,
    UserFactory,
)
from tests.documents import RESUME_TEXT, make_docx, make_pdf
from tests.fakes import FAKE_STORAGE_URL, InMemoryStorage
from tests.helpers import auth_headers

RESUMES_URL = "/api/v1/resumes"
PDF_TYPE = "application/pdf"
DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


@pytest.fixture
def candidate(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", role=UserRole.CANDIDATE)


@pytest.fixture
def headers(client: TestClient, candidate: User) -> dict[str, str]:
    return auth_headers(client, candidate.email)


def upload(
    client: TestClient,
    headers: dict[str, str],
    data: bytes,
    file_name: str = "Cara Khan Resume.pdf",
    content_type: str = PDF_TYPE,
):
    return client.post(
        RESUMES_URL,
        files={"file": (file_name, data, content_type)},
        headers=headers,
    )


def _count_resumes(db_session: Session) -> int:
    return db_session.scalar(select(func.count()).select_from(Resume)) or 0


class TestAccessControl:
    @pytest.mark.parametrize(
        ("method", "path"),
        [
            ("get", ""),
            ("post", ""),
            ("get", f"/{uuid.uuid4()}/download-url"),
            ("delete", f"/{uuid.uuid4()}"),
        ],
    )
    def test_anonymous_requests_get_401(
        self, client: TestClient, method: str, path: str
    ) -> None:
        assert client.request(method, RESUMES_URL + path).status_code == 401

    def test_recruiters_get_403(
        self, client: TestClient, user_factory: UserFactory
    ) -> None:
        recruiter = user_factory(email="rita@example.com", role=UserRole.RECRUITER)
        headers = auth_headers(client, recruiter.email)

        assert client.get(RESUMES_URL, headers=headers).status_code == 403
        assert upload(client, headers, make_pdf()).status_code == 403


class TestUpload:
    @pytest.mark.parametrize(
        ("data", "file_name", "file_format", "media_type"),
        [
            (make_pdf(), "Cara Khan Resume.pdf", "pdf", PDF_TYPE),
            (make_docx(), "cara.docx", "docx", DOCX_TYPE),
        ],
        ids=["pdf", "docx"],
    )
    def test_stores_the_file_and_its_text(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        storage: InMemoryStorage,
        db_session: Session,
        data: bytes,
        file_name: str,
        file_format: str,
        media_type: str,
    ) -> None:
        response = upload(client, headers, data, file_name)

        assert response.status_code == 201, response.text
        body = response.json()
        assert body["file_name"] == file_name
        assert body["file_format"] == file_format
        assert body["size_bytes"] == len(data)
        assert "uploaded_at" in body
        assert "extracted_text" not in body
        assert "storage_path" not in body

        saved = db_session.get(Resume, uuid.UUID(body["id"]))
        assert saved is not None
        assert saved.candidate_id == candidate.id
        assert saved.extracted_text == RESUME_TEXT
        assert saved.storage_path == f"{candidate.id}/{saved.id}.{file_format}"
        assert storage.files[saved.storage_path] == data
        assert storage.content_types[saved.storage_path] == media_type

    def test_trusts_the_content_not_the_declared_type_or_name(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = upload(client, headers, make_docx(), "resume.pdf", "application/pdf")

        assert response.status_code == 201
        assert response.json()["file_format"] == "docx"

    def test_rejects_other_file_types(
        self, client: TestClient, headers: dict[str, str], db_session: Session
    ) -> None:
        response = upload(client, headers, b"\x89PNG\r\n\x1a\n", "me.pdf")

        assert response.status_code == 415
        assert response.json()["error"] == {
            "code": "unsupported_media_type",
            "message": "Upload a PDF or DOCX file",
        }
        assert _count_resumes(db_session) == 0

    def test_rejects_an_empty_file(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = upload(client, headers, b"")

        assert response.status_code == 422
        assert response.json()["error"]["message"] == "The file is empty"

    def test_accepts_a_file_at_the_size_limit(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        data = make_pdf()
        # Bytes after %%EOF are ignored by PDF readers.
        padded = data + b"\n" * (MAX_RESUME_BYTES - len(data))

        assert upload(client, headers, padded).status_code == 201

    def test_rejects_a_file_over_the_size_limit(
        self,
        client: TestClient,
        headers: dict[str, str],
        storage: InMemoryStorage,
    ) -> None:
        data = make_pdf()
        padded = data + b"\n" * (MAX_RESUME_BYTES - len(data) + 1)

        response = upload(client, headers, padded)

        assert response.status_code == 413
        assert response.json()["error"] == {
            "code": "payload_too_large",
            "message": "Resumes can be at most 5 MB",
        }
        assert storage.files == {}

    def test_rejects_a_file_without_text(
        self,
        client: TestClient,
        headers: dict[str, str],
        storage: InMemoryStorage,
    ) -> None:
        response = upload(client, headers, make_pdf(""))

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "unprocessable"
        assert "scanned" in response.json()["error"]["message"]
        assert storage.files == {}

    def test_requires_a_file_field(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = client.post(RESUMES_URL, headers=headers)

        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"

    def test_limits_how_many_resumes_a_candidate_keeps(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        resume_factory: ResumeFactory,
        storage: InMemoryStorage,
        db_session: Session,
    ) -> None:
        for _ in range(MAX_RESUMES_PER_CANDIDATE):
            resume_factory(candidate)
        stored_before = dict(storage.files)

        response = upload(client, headers, make_pdf())

        assert response.status_code == 409
        assert response.json()["error"]["message"] == (
            "You can keep up to 5 resumes. Delete one to upload another."
        )
        assert storage.files == stored_before
        assert _count_resumes(db_session) == MAX_RESUMES_PER_CANDIDATE

    def test_other_candidates_resumes_do_not_count(
        self,
        client: TestClient,
        headers: dict[str, str],
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
    ) -> None:
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        for _ in range(MAX_RESUMES_PER_CANDIDATE):
            resume_factory(other)

        assert upload(client, headers, make_pdf()).status_code == 201

    def test_storage_outage_is_a_503_and_saves_nothing(
        self,
        client: TestClient,
        headers: dict[str, str],
        storage: InMemoryStorage,
        db_session: Session,
    ) -> None:
        storage.fail_upload = True

        response = upload(client, headers, make_pdf())

        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"
        assert _count_resumes(db_session) == 0

    def test_a_database_failure_removes_the_stored_file(
        self,
        client: TestClient,
        headers: dict[str, str],
        storage: InMemoryStorage,
        db_session: Session,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        def broken_add(*_: object) -> None:
            raise RuntimeError("database down")

        monkeypatch.setattr(ResumeRepository, "add", broken_add)

        response = upload(client, headers, make_pdf())

        assert response.status_code == 500
        assert storage.files == {}
        assert _count_resumes(db_session) == 0

    def test_never_logs_the_resume_text_or_file_name(
        self,
        client: TestClient,
        headers: dict[str, str],
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        with caplog.at_level(logging.DEBUG):
            assert upload(client, headers, make_pdf(), "Cara Khan.pdf").is_success

        logged = " ".join(
            f"{record.getMessage()} {record.__dict__}" for record in caplog.records
        )
        assert "Resume uploaded" in logged
        assert "Frontend Engineer" not in logged
        assert "Cara Khan" not in logged


class TestSanitizeFileName:
    @pytest.mark.parametrize(
        ("raw", "expected"),
        [
            ("resume.pdf", "resume.pdf"),
            ("../../etc/passwd.pdf", "passwd.pdf"),
            ("C:\\Users\\cara\\cv.pdf", "cv.pdf"),
            ("  cv\r\n\x00.pdf  ", "cv.pdf"),
            ("", "resume.pdf"),
            (None, "resume.pdf"),
            ("folder/", "resume.pdf"),
            ("a" * 300 + ".pdf", "a" * 251 + ".pdf"),
            ("b" * 300, "b" * 255),
        ],
    )
    def test_sanitizes(self, raw: str | None, expected: str) -> None:
        assert sanitize_file_name(raw, ResumeFormat.PDF) == expected

    def test_upload_stores_the_sanitized_name(
        self, client: TestClient, headers: dict[str, str]
    ) -> None:
        response = upload(client, headers, make_pdf(), "../secret/cv.pdf")

        assert response.json()["file_name"] == "cv.pdf"


class TestList:
    def test_lists_only_own_resumes_newest_first(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
    ) -> None:
        now = datetime(2026, 12, 20, tzinfo=UTC)
        older = resume_factory(candidate, file_name="old.pdf", created_at=now)
        newer = resume_factory(
            candidate, file_name="new.pdf", created_at=now + timedelta(days=1)
        )
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        resume_factory(other, file_name="omar.pdf")

        response = client.get(RESUMES_URL, headers=headers)

        assert response.status_code == 200
        assert [item["id"] for item in response.json()] == [
            str(newer.id),
            str(older.id),
        ]

    def test_empty_list(self, client: TestClient, headers: dict[str, str]) -> None:
        assert client.get(RESUMES_URL, headers=headers).json() == []


def download_url(resume_id: object) -> str:
    return f"{RESUMES_URL}/{resume_id}/download-url"


class TestDownload:
    def test_gives_a_short_lived_link_to_own_resume(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        resume_factory: ResumeFactory,
    ) -> None:
        resume = resume_factory(candidate, file_name="Cara Khan CV.pdf")

        response = client.get(download_url(resume.id), headers=headers)

        assert response.status_code == 200
        assert response.json() == {
            "url": (
                f"{FAKE_STORAGE_URL}/{resume.storage_path}"
                "?expires_in=60&download=Cara%20Khan%20CV.pdf"
            ),
            "expires_in": 60,
        }
        assert response.headers["cache-control"] == "private, no-store"

    def test_another_candidates_resume_looks_missing(
        self,
        client: TestClient,
        headers: dict[str, str],
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
    ) -> None:
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        foreign = resume_factory(other)

        hidden = client.get(download_url(foreign.id), headers=headers)
        unknown = client.get(download_url(uuid.uuid4()), headers=headers)

        assert hidden.status_code == unknown.status_code == 404
        assert hidden.json() == unknown.json()

    def test_storage_outage_is_a_503(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        resume_factory: ResumeFactory,
        storage: InMemoryStorage,
    ) -> None:
        resume = resume_factory(candidate)
        storage.fail_download_url = True

        response = client.get(download_url(resume.id), headers=headers)

        assert response.status_code == 503
        assert response.json()["error"]["code"] == "service_unavailable"


class TestDelete:
    def test_deletes_the_record_and_the_file(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        resume_factory: ResumeFactory,
        storage: InMemoryStorage,
        db_session: Session,
    ) -> None:
        resume = resume_factory(candidate)

        response = client.delete(f"{RESUMES_URL}/{resume.id}", headers=headers)

        assert response.status_code == 204
        assert _count_resumes(db_session) == 0
        assert resume.storage_path not in storage.files

    def test_a_storage_failure_still_deletes_the_record(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        resume_factory: ResumeFactory,
        storage: InMemoryStorage,
        db_session: Session,
    ) -> None:
        resume = resume_factory(candidate)
        storage.fail_delete = True

        response = client.delete(f"{RESUMES_URL}/{resume.id}", headers=headers)

        assert response.status_code == 204
        assert _count_resumes(db_session) == 0

    def test_a_resume_sent_with_an_application_is_kept(
        self,
        client: TestClient,
        headers: dict[str, str],
        candidate: User,
        user_factory: UserFactory,
        job_factory: JobFactory,
        resume_factory: ResumeFactory,
        application_factory: ApplicationFactory,
        storage: InMemoryStorage,
        db_session: Session,
    ) -> None:
        recruiter = user_factory(email="rita@example.com", role=UserRole.RECRUITER)
        job = job_factory(recruiter, status=JobStatus.PUBLISHED)
        resume = resume_factory(candidate)
        application_factory(job, candidate, resume_id=resume.id)

        response = client.delete(f"{RESUMES_URL}/{resume.id}", headers=headers)

        assert response.status_code == 409
        assert response.json()["error"]["message"] == (
            "This resume was sent with an application, so it can't be deleted"
        )
        assert _count_resumes(db_session) == 1
        assert resume.storage_path in storage.files

    def test_another_candidates_resume_cannot_be_deleted(
        self,
        client: TestClient,
        headers: dict[str, str],
        user_factory: UserFactory,
        resume_factory: ResumeFactory,
        db_session: Session,
    ) -> None:
        other = user_factory(email="omar@example.com", role=UserRole.CANDIDATE)
        foreign = resume_factory(other)

        response = client.delete(f"{RESUMES_URL}/{foreign.id}", headers=headers)

        assert response.status_code == 404
        assert _count_resumes(db_session) == 1
