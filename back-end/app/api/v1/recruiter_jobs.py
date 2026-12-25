import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import JobServiceDep, RecruiterDep
from app.schemas.common import Page, PageParams, get_page_params
from app.schemas.job import JobInput, JobListFilters, JobResponse

router = APIRouter(prefix="/recruiter/jobs", tags=["recruiter jobs"])

PageDep = Annotated[PageParams, Depends(get_page_params)]


@router.post(
    "",
    response_model=JobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a job (starts as a draft)",
)
def create_job(
    payload: JobInput, recruiter: RecruiterDep, jobs: JobServiceDep
) -> JobResponse:
    return JobResponse.model_validate(jobs.create(recruiter, payload))


@router.get(
    "",
    response_model=Page[JobResponse],
    summary="List the signed-in recruiter's jobs",
)
def list_jobs(
    recruiter: RecruiterDep,
    jobs: JobServiceDep,
    page: PageDep,
    filters: Annotated[JobListFilters, Query()],
) -> Page[JobResponse]:
    return jobs.list_jobs(recruiter, filters, page)


@router.get("/{job_id}", response_model=JobResponse, summary="Get one of your jobs")
def get_job(
    job_id: uuid.UUID, recruiter: RecruiterDep, jobs: JobServiceDep
) -> JobResponse:
    return JobResponse.model_validate(jobs.get(recruiter, job_id))


@router.put("/{job_id}", response_model=JobResponse, summary="Replace a job's details")
def replace_job(
    job_id: uuid.UUID,
    payload: JobInput,
    recruiter: RecruiterDep,
    jobs: JobServiceDep,
) -> JobResponse:
    return JobResponse.model_validate(jobs.replace(recruiter, job_id, payload))


@router.post(
    "/{job_id}/publish",
    response_model=JobResponse,
    summary="Publish a draft, or reopen a closed job",
)
def publish_job(
    job_id: uuid.UUID, recruiter: RecruiterDep, jobs: JobServiceDep
) -> JobResponse:
    return JobResponse.model_validate(jobs.publish(recruiter, job_id))


@router.post(
    "/{job_id}/close",
    response_model=JobResponse,
    summary="Close a published job to new applications",
)
def close_job(
    job_id: uuid.UUID, recruiter: RecruiterDep, jobs: JobServiceDep
) -> JobResponse:
    return JobResponse.model_validate(jobs.close(recruiter, job_id))
