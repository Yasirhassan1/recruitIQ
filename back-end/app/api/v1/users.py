from fastapi import APIRouter

from app.api.deps import CurrentUserDep
from app.schemas.auth import UserResponse

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserResponse, summary="Get the signed-in user")
def read_current_user(user: CurrentUserDep) -> UserResponse:
    return UserResponse.model_validate(user)
