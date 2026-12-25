from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import AuthServiceDep
from app.schemas.auth import RegisterRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a candidate or recruiter account",
)
def register(payload: RegisterRequest, auth_service: AuthServiceDep) -> UserResponse:
    return UserResponse.model_validate(auth_service.register(payload))


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Exchange email and password for an access token",
)
def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    auth_service: AuthServiceDep,
) -> TokenResponse:
    # OAuth2 password flow names the field "username"; it carries the email.
    return auth_service.login(form.username, form.password)
