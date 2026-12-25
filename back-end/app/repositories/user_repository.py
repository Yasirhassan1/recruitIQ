import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User, UserRole


def normalize_email(email: str) -> str:
    return email.strip().lower()


class UserRepository:
    """Database access for users. Does not commit; the service owns the transaction."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        return self._session.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        statement = select(User).where(User.email == normalize_email(email))
        return self._session.scalars(statement).one_or_none()

    def add(
        self,
        *,
        email: str,
        password_hash: str,
        full_name: str,
        role: UserRole,
    ) -> User:
        user = User(
            email=normalize_email(email),
            password_hash=password_hash,
            full_name=full_name,
            role=role,
        )
        self._session.add(user)
        self._session.flush()
        return user
