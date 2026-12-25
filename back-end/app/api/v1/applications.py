from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import ApplicationServiceDep, CandidateDep
from app.schemas.application import (
    ApplicationCreate,
    ApplicationListFilters,
    ApplicationResponse,
)
from app.schemas.common import Page, PageParams, get_page_params

router = APIRouter(prefix="/applications", tags=["applications"])

PageDep = Annotated[PageParams, Depends(get_page_params)]


@router.post(
    "",
    response_model=ApplicationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Apply to a published job",
    responses={
        404: {"description": "The job is not open, or the resume is not yours"},
        409: {"description": "The candidate has already applied to this job"},
    },
)
def apply(
    payload: ApplicationCreate,
    candidate: CandidateDep,
    applications: ApplicationServiceDep,
) -> ApplicationResponse:
    return applications.apply(candidate, payload)


@router.get(
    "",
    response_model=Page[ApplicationResponse],
    summary="List the signed-in candidate's applications, newest first",
)
def list_my_applications(
    candidate: CandidateDep,
    applications: ApplicationServiceDep,
    page: PageDep,
    filters: Annotated[ApplicationListFilters, Query()],
) -> Page[ApplicationResponse]:
    return applications.list_mine(candidate, filters, page)
