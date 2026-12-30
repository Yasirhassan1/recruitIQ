import uuid
from typing import Annotated

from fastapi import APIRouter, File, Response, UploadFile, status

from app.api.deps import CandidateDep, ResumeServiceDep
from app.api.files import NO_STORE
from app.schemas.resume import DownloadLinkResponse, ResumeResponse
from app.schemas.screening import ResumeProfileStatus
from app.services.resume_service import MAX_RESUME_BYTES

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.post(
    "",
    response_model=ResumeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a resume (PDF or DOCX, at most 5 MB)",
    responses={
        409: {"description": "The candidate already keeps the maximum of resumes"},
        413: {"description": "The file is larger than 5 MB"},
        415: {"description": "The file is not a PDF or DOCX document"},
        422: {"description": "No text could be extracted from the file"},
        503: {"description": "File storage is unavailable"},
    },
)
def upload_resume(
    file: Annotated[UploadFile, File()],
    candidate: CandidateDep,
    resumes: ResumeServiceDep,
) -> ResumeResponse:
    # One byte past the limit is enough to know the file is too large.
    data = file.file.read(MAX_RESUME_BYTES + 1)
    return resumes.upload(candidate, file.filename, data)


@router.get(
    "",
    response_model=list[ResumeResponse],
    summary="List the signed-in candidate's resumes, newest first",
    description="Not paginated: a candidate keeps at most five resumes.",
)
def list_my_resumes(
    candidate: CandidateDep, resumes: ResumeServiceDep
) -> list[ResumeResponse]:
    return resumes.list_mine(candidate)


@router.get(
    "/{resume_id}/profile",
    response_model=ResumeProfileStatus,
    summary="See what AI screening extracted from one of your resumes",
    responses={404: {"description": "Unknown resume"}},
)
def get_my_resume_profile(
    resume_id: uuid.UUID, candidate: CandidateDep, resumes: ResumeServiceDep
) -> ResumeProfileStatus:
    return resumes.profile(candidate, resume_id)


@router.get(
    "/{resume_id}/download-url",
    response_model=DownloadLinkResponse,
    summary="Get a short-lived link that downloads one of your resumes",
    responses={503: {"description": "File storage is unavailable"}},
)
def get_my_resume_download_url(
    resume_id: uuid.UUID,
    candidate: CandidateDep,
    resumes: ResumeServiceDep,
    response: Response,
) -> DownloadLinkResponse:
    response.headers.update(NO_STORE)
    return resumes.download_link(candidate, resume_id)


@router.delete(
    "/{resume_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a resume that was not sent with any application",
    responses={409: {"description": "The resume was sent with an application"}},
)
def delete_resume(
    resume_id: uuid.UUID, candidate: CandidateDep, resumes: ResumeServiceDep
) -> None:
    resumes.delete(candidate, resume_id)
