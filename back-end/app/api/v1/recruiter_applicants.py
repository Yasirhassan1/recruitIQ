import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel

from app.api.deps import ApplicantServiceDep, RecruiterDep
from app.api.files import NO_STORE
from app.schemas.application import (
    ApplicantFilters,
    ApplicantResponse,
    StageCounts,
    StageUpdate,
)
from app.schemas.common import Page, PageParams, SearchText, get_page_params
from app.schemas.resume import DownloadLinkResponse
from app.schemas.screening import ApplicantScreening

router = APIRouter(prefix="/recruiter", tags=["recruiter applicants"])

PageDep = Annotated[PageParams, Depends(get_page_params)]


class StageCountsQuery(BaseModel):
    search: SearchText = None


@router.get(
    "/jobs/{job_id}/applications",
    response_model=Page[ApplicantResponse],
    summary="List the applicants of one of your jobs",
    description="Search matches the candidate's name or email.",
)
def list_applicants(
    job_id: uuid.UUID,
    recruiter: RecruiterDep,
    applicants: ApplicantServiceDep,
    page: PageDep,
    filters: Annotated[ApplicantFilters, Query()],
) -> Page[ApplicantResponse]:
    return applicants.list_applicants(recruiter, job_id, filters, page)


@router.get(
    "/jobs/{job_id}/applications/stage-counts",
    response_model=StageCounts,
    summary="Count one of your job's applicants per pipeline stage",
)
def stage_counts(
    job_id: uuid.UUID,
    recruiter: RecruiterDep,
    applicants: ApplicantServiceDep,
    query: Annotated[StageCountsQuery, Query()],
) -> StageCounts:
    return applicants.stage_counts(recruiter, job_id, query.search)


@router.patch(
    "/applications/{application_id}",
    response_model=ApplicantResponse,
    summary="Move an applicant to another pipeline stage",
    responses={409: {"description": "The move is not allowed from the current stage"}},
)
def move_applicant(
    application_id: uuid.UUID,
    payload: StageUpdate,
    recruiter: RecruiterDep,
    applicants: ApplicantServiceDep,
) -> ApplicantResponse:
    return applicants.move(recruiter, application_id, payload.status)


@router.get(
    "/applications/{application_id}/screening",
    response_model=ApplicantScreening,
    summary="See an applicant's AI match score, why, and their parsed resume",
    responses={404: {"description": "Unknown application"}},
)
def get_applicant_screening(
    application_id: uuid.UUID,
    recruiter: RecruiterDep,
    applicants: ApplicantServiceDep,
) -> ApplicantScreening:
    return applicants.screening(recruiter, application_id)


@router.get(
    "/applications/{application_id}/resume/download-url",
    response_model=DownloadLinkResponse,
    summary="Get a short-lived link that downloads an applicant's resume",
    responses={
        404: {"description": "Unknown application, or it has no resume"},
        503: {"description": "File storage is unavailable"},
    },
)
def get_applicant_resume_download_url(
    application_id: uuid.UUID,
    recruiter: RecruiterDep,
    applicants: ApplicantServiceDep,
    response: Response,
) -> DownloadLinkResponse:
    response.headers.update(NO_STORE)
    return applicants.resume_download_link(recruiter, application_id)
