from unittest.mock import patch

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import (
    AuthenticationError,
    ConflictError,
    PermissionDeniedError,
)
from app.core.security import decode_access_token, verify_password
from app.models.user import UserRole
from app.repositories.user_repository import UserRepository
from app.schemas.auth import RegisterRequest
from app.services.auth_service import AuthService
from tests.conftest import DEFAULT_PASSWORD, TEST_JWT_SECRET, UserFactory


@pytest.fixture
def service(db_session: Session, test_settings: Settings) -> AuthService:
    return AuthService(db_session, test_settings)


def _request(**overrides: object) -> RegisterRequest:
    data: dict[str, object] = {
        "email": "jane@example.com",
        "password": DEFAULT_PASSWORD,
        "full_name": "Jane Doe",
        "role": UserRole.RECRUITER,
    }
    data.update(overrides)
    return RegisterRequest.model_validate(data)


class TestRegister:
    def test_creates_user_with_hashed_password(self, service: AuthService) -> None:
        user = service.register(_request())

        assert user.email == "jane@example.com"
        assert user.role is UserRole.RECRUITER
        assert user.password_hash != DEFAULT_PASSWORD
        assert verify_password(DEFAULT_PASSWORD, user.password_hash)

    def test_duplicate_email_raises_conflict(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        user_factory(email="jane@example.com")

        with pytest.raises(ConflictError):
            service.register(_request(email="JANE@Example.com"))

    def test_race_on_unique_constraint_raises_conflict(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        # The other request's row exists, but this one's check ran before it did:
        # the real unique constraint must turn the failed insert into a conflict.
        user_factory(email="jane@example.com")

        with (
            patch.object(UserRepository, "get_by_email", return_value=None),
            pytest.raises(ConflictError),
        ):
            service.register(_request(email="jane@example.com"))

    def test_commit_failure_from_a_race_raises_conflict(
        self, service: AuthService, db_session: Session
    ) -> None:
        race = IntegrityError("INSERT", {}, Exception("duplicate key"))

        with (
            patch.object(db_session, "commit", side_effect=race),
            pytest.raises(ConflictError),
        ):
            service.register(_request())


class TestAuthenticate:
    def test_valid_credentials_return_user(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        created = user_factory()

        assert (
            service.authenticate("JANE@example.com", DEFAULT_PASSWORD).id == created.id
        )

    def test_wrong_password_is_rejected(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        user_factory()

        with pytest.raises(AuthenticationError, match="Incorrect email or password"):
            service.authenticate("jane@example.com", "Wr0ngPassword")

    def test_unknown_email_gives_same_error_and_still_hashes(
        self, service: AuthService
    ) -> None:
        with (
            patch("app.services.auth_service.verify_dummy_password") as dummy,
            pytest.raises(AuthenticationError, match="Incorrect email or password"),
        ):
            service.authenticate("ghost@example.com", DEFAULT_PASSWORD)

        dummy.assert_called_once_with(DEFAULT_PASSWORD)

    def test_inactive_user_is_forbidden(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        user_factory(is_active=False)

        with pytest.raises(PermissionDeniedError):
            service.authenticate("jane@example.com", DEFAULT_PASSWORD)


class TestTokens:
    def test_login_issues_token_for_user(
        self, service: AuthService, user_factory: UserFactory, test_settings: Settings
    ) -> None:
        user = user_factory(role=UserRole.RECRUITER)

        token = service.login("jane@example.com", DEFAULT_PASSWORD)
        payload = decode_access_token(
            token.access_token, secret_key=TEST_JWT_SECRET, algorithm="HS256"
        )

        assert token.token_type == "bearer"
        assert token.expires_in == test_settings.access_token_expire_minutes * 60
        assert payload.user_id == user.id
        assert payload.role == "recruiter"

    def test_get_user_from_valid_token(
        self, service: AuthService, user_factory: UserFactory
    ) -> None:
        user = user_factory()
        token = service.issue_token(user).access_token

        assert service.get_user_from_token(token).id == user.id

    def test_invalid_token_raises_authentication_error(
        self, service: AuthService
    ) -> None:
        with pytest.raises(AuthenticationError):
            service.get_user_from_token("garbage")

    def test_token_for_deleted_user_is_rejected(
        self, service: AuthService, user_factory: UserFactory, db_session: Session
    ) -> None:
        user = user_factory()
        token = service.issue_token(user).access_token
        db_session.delete(user)
        db_session.commit()

        with pytest.raises(AuthenticationError):
            service.get_user_from_token(token)

    def test_token_for_deactivated_user_is_forbidden(
        self, service: AuthService, user_factory: UserFactory, db_session: Session
    ) -> None:
        user = user_factory()
        token = service.issue_token(user).access_token
        user.is_active = False
        db_session.commit()

        with pytest.raises(PermissionDeniedError):
            service.get_user_from_token(token)
