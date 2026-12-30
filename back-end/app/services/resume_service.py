import logging
import re
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import (
    ConflictError,
    NotFoundError,
    PayloadTooLargeError,
    ServiceUnavailableError,
    UnprocessableError,
    UnsupportedMediaTypeError,
)
from app.models.ai_task import AiTaskKind
from app.models.resume import Resume, ResumeFormat
from app.models.user import User
from app.repositories.ai_task_repository import AiTaskRepository
from app.repositories.resume_profile_repository import ResumeProfileRepository
from app.repositories.resume_repository import ResumeRepository
from app.schemas.resume import DownloadLinkResponse, ResumeResponse
from app.schemas.screening import (
    ResumeProfileResponse,
    ResumeProfileStatus,
    ScreeningState,
)
from app.services.resume_text import (
    UnreadableResumeError,
    UnsupportedFormatError,
    detect_format,
    extract_text,
)
from app.storage import FileStorage, StorageError

logger = logging.getLogger(__name__)

MAX_RESUME_BYTES = 5 * 1024 * 1024
MAX_RESUMES_PER_CANDIDATE = 5
MAX_FILE_NAME_LENGTH = 255
# Long enough to start a download, short enough that a leaked link soon expires.
DOWNLOAD_LINK_TTL_SECONDS = 60

RESUME_NOT_FOUND_MESSAGE = "Resume not found"


class ResumeNotFoundError(NotFoundError):
    # Its own code: when applying, clients tell it apart from a closed job.
    code = "resume_not_found"

    def __init__(self) -> None:
        super().__init__(RESUME_NOT_FOUND_MESSAGE)


STORAGE_UNAVAILABLE_MESSAGE = (
    "File storage is unavailable right now. Please try again in a moment."
)
UNREADABLE_MESSAGE = (
    "We couldn't read any text from this file. If it is a scanned or "
    "image-only document, export your resume from your editor as a PDF or "
    "DOCX and upload that instead."
)

_CONTROL_CHARACTERS = re.compile(r"[\x00-\x1f\x7f]")


def sanitize_file_name(raw: str | None, file_format: ResumeFormat) -> str:
    """The name to show for an upload: no folders or control characters."""
    name = re.split(r"[\\/]", raw or "")[-1]
    name = _CONTROL_CHARACTERS.sub("", name).strip()
    if not name:
        return f"resume.{file_format.value}"
    if len(name) <= MAX_FILE_NAME_LENGTH:
        return name
    stem, dot, extension = name.rpartition(".")
    if not dot or len(extension) > 10:
        return name[:MAX_FILE_NAME_LENGTH]
    return f"{stem[: MAX_FILE_NAME_LENGTH - len(extension) - 1]}.{extension}"


def resume_download_link(storage: FileStorage, resume: Resume) -> DownloadLinkResponse:
    """The browser downloads straight from storage, as a normal file download.
    Callers must check that the user may see `resume` first."""
    try:
        url = storage.create_download_url(
            resume.storage_path, resume.file_name, DOWNLOAD_LINK_TTL_SECONDS
        )
    except StorageError as exc:
        raise ServiceUnavailableError(STORAGE_UNAVAILABLE_MESSAGE) from exc
    return DownloadLinkResponse(url=url, expires_in=DOWNLOAD_LINK_TTL_SECONDS)


class ResumeService:
    """A candidate's resumes: upload with text extraction, list, download, delete."""

    def __init__(self, session: Session, storage: FileStorage) -> None:
        self._session = session
        self._resumes = ResumeRepository(session)
        self._tasks = AiTaskRepository(session)
        self._profiles = ResumeProfileRepository(session)
        self._storage = storage

    def upload(
        self, candidate: User, file_name: str | None, data: bytes
    ) -> ResumeResponse:
        """Validate and store a resume. `data` may be cut off one byte past the
        limit by the caller, which is enough to detect an oversized file."""
        if not data:
            raise UnprocessableError("The file is empty")
        if len(data) > MAX_RESUME_BYTES:
            raise PayloadTooLargeError("Resumes can be at most 5 MB")
        try:
            file_format = detect_format(data)
        except UnsupportedFormatError as exc:
            raise UnsupportedMediaTypeError("Upload a PDF or DOCX file") from exc
        try:
            text = extract_text(data, file_format)
        except UnreadableResumeError as exc:
            raise UnprocessableError(UNREADABLE_MESSAGE) from exc
        if self._resumes.count_for_candidate(candidate.id) >= MAX_RESUMES_PER_CANDIDATE:
            raise ConflictError(
                f"You can keep up to {MAX_RESUMES_PER_CANDIDATE} resumes. "
                "Delete one to upload another."
            )

        resume_id = uuid.uuid4()
        # Built from ids only: the uploaded name never reaches the storage path.
        storage_path = f"{candidate.id}/{resume_id}.{file_format.value}"
        try:
            self._storage.upload(storage_path, data, file_format.media_type)
        except StorageError as exc:
            raise ServiceUnavailableError(STORAGE_UNAVAILABLE_MESSAGE) from exc

        try:
            resume = self._resumes.add(
                Resume(
                    id=resume_id,
                    candidate_id=candidate.id,
                    file_name=sanitize_file_name(file_name, file_format),
                    file_format=file_format,
                    size_bytes=len(data),
                    storage_path=storage_path,
                    extracted_text=text,
                )
            )
            self._tasks.enqueue(AiTaskKind.PARSE_RESUME, [resume.id])
            self._session.commit()
        except Exception:
            self._session.rollback()
            self._delete_stored_file(storage_path)
            raise

        logger.info(
            "Resume uploaded",
            extra={"resume_id": str(resume.id), "size_bytes": len(data)},
        )
        return ResumeResponse.model_validate(resume)

    def list_mine(self, candidate: User) -> list[ResumeResponse]:
        return [
            ResumeResponse.model_validate(resume)
            for resume in self._resumes.list_for_candidate(candidate.id)
        ]

    def download_link(
        self, candidate: User, resume_id: uuid.UUID
    ) -> DownloadLinkResponse:
        return resume_download_link(self._storage, self._get_own(candidate, resume_id))

    def profile(self, candidate: User, resume_id: uuid.UUID) -> ResumeProfileStatus:
        """What AI screening extracted from one of the candidate's resumes.
        Scores are never shown to candidates."""
        resume = self._get_own(candidate, resume_id)
        profile = self._profiles.get_for_resume(resume.id)
        if profile is not None:
            return ResumeProfileStatus(
                state=ScreeningState.COMPLETE,
                profile=ResumeProfileResponse.model_validate(profile),
            )
        if self._tasks.failed_targets(AiTaskKind.PARSE_RESUME, [resume.id]):
            return ResumeProfileStatus(state=ScreeningState.FAILED)
        return ResumeProfileStatus(state=ScreeningState.IN_PROGRESS)

    def delete(self, candidate: User, resume_id: uuid.UUID) -> None:
        resume = self._get_own(candidate, resume_id)
        # Recruiters must still be able to open the resume an application was sent with.
        if self._resumes.is_attached_to_application(resume.id):
            raise ConflictError(
                "This resume was sent with an application, so it can't be deleted"
            )
        self._resumes.delete(resume)
        self._session.commit()
        self._delete_stored_file(resume.storage_path)
        logger.info("Resume deleted", extra={"resume_id": str(resume.id)})

    def _get_own(self, candidate: User, resume_id: uuid.UUID) -> Resume:
        resume = self._resumes.get_for_candidate(resume_id, candidate.id)
        if resume is None:
            raise ResumeNotFoundError
        return resume

    def _delete_stored_file(self, storage_path: str) -> None:
        # Best effort: the database is the source of truth; an orphaned file
        # is harmless and logged for cleanup.
        try:
            self._storage.delete(storage_path)
        except StorageError:
            logger.warning(
                "Stored resume file could not be deleted",
                extra={"storage_path": storage_path},
            )
