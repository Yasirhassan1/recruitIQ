import logging
import uuid
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import (
    AuthenticationError,
    ConflictError,
    PermissionDeniedError,
)
from app.core.security import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    password_version,
    verify_dummy_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import RegisterRequest, TokenResponse

logger = logging.getLogger(__name__)

SECONDS_PER_MINUTE = 60
INVALID_CREDENTIALS_MESSAGE = "Incorrect email or password"
INVALID_TOKEN_MESSAGE = "Could not validate credentials"
INACTIVE_ACCOUNT_MESSAGE = "This account has been deactivated"
EMAIL_TAKEN_MESSAGE = "An account with this email already exists"
SESSION_ENDED_MESSAGE = "Your password was changed. Sign in again."


class AuthService:
    """Registration, login and token-to-user resolution."""

    def __init__(self, session: Session, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._users = UserRepository(session)

    def register(self, data: RegisterRequest) -> User:
        if self._users.get_by_email(data.email) is not None:
            raise ConflictError(EMAIL_TAKEN_MESSAGE)

        password_hash = hash_password(data.password)
        try:
            # The insert is flushed inside add(), so it can fail here as well as
            # at commit.
            user = self._users.add(
                email=data.email,
                password_hash=password_hash,
                full_name=data.full_name,
                role=data.role,
            )
            self._session.commit()
        except IntegrityError as exc:
            # Two concurrent registrations can both pass the check above.
            self._session.rollback()
            raise ConflictError(EMAIL_TAKEN_MESSAGE) from exc

        self._session.refresh(user)
        logger.info(
            "User registered", extra={"user_id": str(user.id), "role": user.role}
        )
        return user

    def authenticate(self, email: str, password: str) -> User:
        user = self._users.get_by_email(email)
        if user is None:
            verify_dummy_password(password)
            raise AuthenticationError(INVALID_CREDENTIALS_MESSAGE)
        if not verify_password(password, user.password_hash):
            raise AuthenticationError(INVALID_CREDENTIALS_MESSAGE)
        self._ensure_active(user)
        return user

    def issue_token(self, user: User) -> TokenResponse:
        expire_minutes = self._settings.access_token_expire_minutes
        token = create_access_token(
            user_id=user.id,
            role=user.role.value,
            secret_key=self._settings.jwt_secret_key.get_secret_value(),
            algorithm=self._settings.jwt_algorithm,
            expires_delta=timedelta(minutes=expire_minutes),
            password_version=password_version(user.password_changed_at),
        )
        return TokenResponse(
            access_token=token, expires_in=expire_minutes * SECONDS_PER_MINUTE
        )

    def login(self, email: str, password: str) -> TokenResponse:
        return self.issue_token(self.authenticate(email, password))

    def get_user_from_token(self, token: str) -> User:
        try:
            payload = decode_access_token(
                token,
                secret_key=self._settings.jwt_secret_key.get_secret_value(),
                algorithm=self._settings.jwt_algorithm,
            )
        except InvalidTokenError as exc:
            raise AuthenticationError(INVALID_TOKEN_MESSAGE) from exc

        user = self._get_user(payload.user_id)
        # A token issued under an earlier password is refused, so changing the
        # password signs out every other session.
        if payload.password_version != password_version(user.password_changed_at):
            raise AuthenticationError(SESSION_ENDED_MESSAGE)
        self._ensure_active(user)
        return user

    def _get_user(self, user_id: uuid.UUID) -> User:
        user = self._users.get_by_id(user_id)
        if user is None:
            raise AuthenticationError(INVALID_TOKEN_MESSAGE)
        return user

    @staticmethod
    def _ensure_active(user: User) -> None:
        if not user.is_active:
            raise PermissionDeniedError(INACTIVE_ACCOUNT_MESSAGE)
