from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import API_V1_PREFIX, Settings
from app.core.exceptions import AuthenticationError, PermissionDeniedError
from app.db.session import get_db
from app.models.user import User, UserRole
from app.services.account_service import AccountService
from app.services.applicant_service import ApplicantService
from app.services.application_service import ApplicationService
from app.services.auth_service import AuthService
from app.services.candidate_profile_service import CandidateProfileService
from app.services.dashboard_service import DashboardService
from app.services.job_board_service import JobBoardService
from app.services.job_service import JobService
from app.services.resume_service import ResumeService
from app.storage import FileStorage

# auto_error=False so a missing token goes through our own error format.
_oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{API_V1_PREFIX}/auth/login", auto_error=False
)


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


SettingsDep = Annotated[Settings, Depends(get_app_settings)]
SessionDep = Annotated[Session, Depends(get_db)]


def get_auth_service(session: SessionDep, settings: SettingsDep) -> AuthService:
    return AuthService(session, settings)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_current_user(
    auth_service: AuthServiceDep,
    token: Annotated[str | None, Depends(_oauth2_scheme)],
) -> User:
    if not token:
        raise AuthenticationError("Not authenticated")
    return auth_service.get_user_from_token(token)


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """Dependency factory: `Depends(require_roles(UserRole.RECRUITER))`."""
    if not allowed_roles:
        raise ValueError("require_roles needs at least one role")

    def dependency(user: CurrentUserDep) -> User:
        if user.role not in allowed_roles:
            raise PermissionDeniedError(
                "You do not have permission to perform this action"
            )
        return user

    return dependency


RecruiterDep = Annotated[User, Depends(require_roles(UserRole.RECRUITER))]
CandidateDep = Annotated[User, Depends(require_roles(UserRole.CANDIDATE))]


def get_job_service(session: SessionDep) -> JobService:
    return JobService(session)


JobServiceDep = Annotated[JobService, Depends(get_job_service)]


def get_job_board_service(session: SessionDep) -> JobBoardService:
    return JobBoardService(session)


JobBoardServiceDep = Annotated[JobBoardService, Depends(get_job_board_service)]


def get_application_service(session: SessionDep) -> ApplicationService:
    return ApplicationService(session)


ApplicationServiceDep = Annotated[ApplicationService, Depends(get_application_service)]


def get_file_storage(request: Request) -> FileStorage:
    return request.app.state.file_storage


FileStorageDep = Annotated[FileStorage, Depends(get_file_storage)]


def get_applicant_service(
    session: SessionDep, storage: FileStorageDep
) -> ApplicantService:
    return ApplicantService(session, storage)


ApplicantServiceDep = Annotated[ApplicantService, Depends(get_applicant_service)]


def get_resume_service(session: SessionDep, storage: FileStorageDep) -> ResumeService:
    return ResumeService(session, storage)


ResumeServiceDep = Annotated[ResumeService, Depends(get_resume_service)]


def get_dashboard_service(session: SessionDep) -> DashboardService:
    return DashboardService(session)


DashboardServiceDep = Annotated[DashboardService, Depends(get_dashboard_service)]


def get_account_service(session: SessionDep, settings: SettingsDep) -> AccountService:
    return AccountService(session, settings)


AccountServiceDep = Annotated[AccountService, Depends(get_account_service)]


def get_candidate_profile_service(session: SessionDep) -> CandidateProfileService:
    return CandidateProfileService(session)


CandidateProfileServiceDep = Annotated[
    CandidateProfileService, Depends(get_candidate_profile_service)
]
