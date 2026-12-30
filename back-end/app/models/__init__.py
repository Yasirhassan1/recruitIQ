"""Import every model here so `Base.metadata` is complete for Alembic and tests."""

from app.models.ai_task import AiTask, AiTaskKind, AiTaskStatus
from app.models.application import Application, ApplicationStatus
from app.models.application_score import ApplicationScore
from app.models.candidate_profile import CandidateProfile
from app.models.education import EducationLevel
from app.models.job import EmploymentType, Job, JobStatus, WorkplaceType
from app.models.resume import Resume, ResumeFormat
from app.models.resume_profile import ResumeProfile
from app.models.user import User, UserRole

__all__ = [
    "AiTask",
    "AiTaskKind",
    "AiTaskStatus",
    "Application",
    "ApplicationScore",
    "ApplicationStatus",
    "CandidateProfile",
    "EducationLevel",
    "EmploymentType",
    "Job",
    "JobStatus",
    "Resume",
    "ResumeFormat",
    "ResumeProfile",
    "User",
    "UserRole",
    "WorkplaceType",
]
