import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import CandidateDep, JobBoardServiceDep
from app.schemas.common import Page, PageParams, get_page_params
from app.schemas.job import PublishedJobFilters, PublishedJobResponse

router = APIRouter(prefix="/jobs", tags=["job board"])

PageDep = Annotated[PageParams, Depends(get_page_params)]


@router.get(
    "",
    response_model=Page[PublishedJobResponse],
    summary="Search published jobs",
    description="Search matches the title or description, case-insensitively.",
)
def search_jobs(
    _candidate: CandidateDep,
    board: JobBoardServiceDep,
    page: PageDep,
    filters: Annotated[PublishedJobFilters, Query()],
) -> Page[PublishedJobResponse]:
    return board.search(filters, page)


@router.get(
    "/{job_id}",
    response_model=PublishedJobResponse,
    summary="Get a published job",
)
def get_job(
    job_id: uuid.UUID, _candidate: CandidateDep, board: JobBoardServiceDep
) -> PublishedJobResponse:
    return board.get(job_id)
