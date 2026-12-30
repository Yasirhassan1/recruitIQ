from fastapi import APIRouter, Response

from app.api.deps import AccountServiceDep, CurrentUserDep
from app.api.files import NO_STORE
from app.schemas.account import AccountUpdate, PasswordChange
from app.schemas.auth import TokenResponse, UserResponse

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserResponse, summary="Get the signed-in user")
def read_current_user(user: CurrentUserDep) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch(
    "/me",
    response_model=UserResponse,
    summary="Update the signed-in user's name",
)
def update_current_user(
    payload: AccountUpdate, user: CurrentUserDep, accounts: AccountServiceDep
) -> UserResponse:
    return UserResponse.model_validate(accounts.update(user, payload))


@router.post(
    "/me/password",
    response_model=TokenResponse,
    summary="Change the signed-in user's password",
    description=(
        "Signs out every other session. The response holds a new access token "
        "for this one."
    ),
    responses={400: {"description": "The current password is incorrect"}},
)
def change_password(
    payload: PasswordChange,
    user: CurrentUserDep,
    accounts: AccountServiceDep,
    response: Response,
) -> TokenResponse:
    response.headers.update(NO_STORE)
    return accounts.change_password(user, payload)
