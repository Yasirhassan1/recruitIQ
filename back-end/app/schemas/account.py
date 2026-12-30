from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator

from app.schemas.auth import PASSWORD_MAX_LENGTH, FullName, Password


class AccountUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: FullName


class PasswordChange(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: Annotated[
        str, Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)
    ]
    new_password: Password

    @field_validator("new_password")
    @classmethod
    def _differs_from_current(cls, value: str, info: ValidationInfo) -> str:
        if value == info.data.get("current_password"):
            raise ValueError("New password must be different from the current one")
        return value
