import logging
from collections.abc import Callable
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import IncorrectPasswordError
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.account import AccountUpdate, PasswordChange
from app.schemas.auth import TokenResponse
from app.services.auth_service import AuthService

logger = logging.getLogger(__name__)

INCORRECT_PASSWORD_MESSAGE = "Your current password is incorrect"


def _utc_now() -> datetime:
    return datetime.now(UTC)


class AccountService:
    """The signed-in user's own account: their name and password."""

    def __init__(
        self,
        session: Session,
        settings: Settings,
        clock: Callable[[], datetime] = _utc_now,
    ) -> None:
        self._session = session
        self._auth = AuthService(session, settings)
        self._clock = clock

    def update(self, user: User, data: AccountUpdate) -> User:
        user.full_name = data.full_name
        self._session.commit()
        self._session.refresh(user)
        logger.info("Account updated", extra={"user_id": str(user.id)})
        return user

    def change_password(self, user: User, data: PasswordChange) -> TokenResponse:
        """Set a new password and sign out every other session. Returns a fresh
        token for the session that made the change."""
        if not verify_password(data.current_password, user.password_hash):
            raise IncorrectPasswordError(INCORRECT_PASSWORD_MESSAGE)

        user.password_hash = hash_password(data.new_password)
        # Tokens carry this as their password version; older ones are refused.
        user.password_changed_at = self._clock()
        self._session.commit()
        self._session.refresh(user)
        logger.info("Password changed", extra={"user_id": str(user.id)})
        return self._auth.issue_token(user)
