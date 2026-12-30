from fastapi import APIRouter

from app.api.v1 import (
    applications,
    auth,
    candidate_profile,
    dashboard,
    health,
    jobs,
    recruiter_applicants,
    recruiter_jobs,
    resumes,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(recruiter_jobs.router)
api_router.include_router(jobs.router)
api_router.include_router(applications.router)
api_router.include_router(resumes.router)
api_router.include_router(recruiter_applicants.router)
api_router.include_router(dashboard.router)
api_router.include_router(candidate_profile.router)
