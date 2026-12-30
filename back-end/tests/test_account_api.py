import logging
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AuthenticationError
from app.core.security import password_version
from app.models.user import FULL_NAME_MAX_LENGTH, User, UserRole
from app.schemas.account import PasswordChange
from app.services.account_service import AccountService
from app.services.auth_service import AuthService
from tests.conftest import DEFAULT_PASSWORD, UserFactory
from tests.helpers import ME_URL, auth_headers, login

PASSWORD_URL = "/api/v1/users/me/password"
NEW_PASSWORD = "N3wer-Passw0rd"


@pytest.fixture
def user(user_factory: UserFactory) -> User:
    return user_factory(email="cara@example.com", full_name="Cara Khan")


def field_errors(response) -> dict[str, str]:
    return {
        detail["field"]: detail["message"]
        for detail in response.json()["error"]["details"]
    }


def change_password(
    client: TestClient,
    headers: dict[str, str],
    current: str = DEFAULT_PASSWORD,
    new: str = NEW_PASSWORD,
):
    return client.post(
        PASSWORD_URL,
        json={"current_password": current, "new_password": new},
        headers=headers,
    )


# --- Name ----------------------------------------------------------------------


class TestUpdateAccount:
    def test_updates_the_name_trimmed(self, client: TestClient, user: User) -> None:
        headers = auth_headers(client, user.email)

        response = client.patch(
            ME_URL, json={"full_name": "  Cara Ahmed Khan  "}, headers=headers
        )

        assert response.status_code == 200
        assert response.json()["full_name"] == "Cara Ahmed Khan"
        assert client.get(ME_URL, headers=headers).json()["full_name"] == (
            "Cara Ahmed Khan"
        )

    def test_works_for_recruiters_too(
        self, client: TestClient, user_factory: UserFactory
    ) -> None:
        recruiter = user_factory(email="rita@example.com", role=UserRole.RECRUITER)

        response = client.patch(
            ME_URL,
            json={"full_name": "Rita Rahman"},
            headers=auth_headers(client, recruiter.email),
        )

        assert response.status_code == 200
        assert response.json()["role"] == "recruiter"

    @pytest.mark.parametrize("full_name", ["", "   ", "x" * (FULL_NAME_MAX_LENGTH + 1)])
    def test_rejects_a_blank_or_too_long_name(
        self, client: TestClient, user: User, full_name: str
    ) -> None:
        response = client.patch(
            ME_URL,
            json={"full_name": full_name},
            headers=auth_headers(client, user.email),
        )

        assert response.status_code == 422
        assert "body.full_name" in field_errors(response)

    def test_cannot_change_the_email_or_role(
        self, client: TestClient, user: User
    ) -> None:
        headers = auth_headers(client, user.email)

        response = client.patch(
            ME_URL,
            json={
                "full_name": "Cara",
                "email": "new@example.com",
                "role": "recruiter",
            },
            headers=headers,
        )

        assert response.status_code == 422
        me = client.get(ME_URL, headers=headers).json()
        assert (me["email"], me["role"]) == ("cara@example.com", "candidate")

    def test_requires_sign_in(self, client: TestClient) -> None:
        response = client.patch(ME_URL, json={"full_name": "Cara"})

        assert response.status_code == 401


# --- Password --------------------------------------------------------------------


class TestChangePassword:
    def test_changes_the_password(self, client: TestClient, user: User) -> None:
        response = change_password(client, auth_headers(client, user.email))

        assert response.status_code == 200
        assert "no-store" in response.headers["cache-control"]
        assert response.json()["token_type"] == "bearer"
        assert login(client, user.email, NEW_PASSWORD).status_code == 200
        assert login(client, user.email, DEFAULT_PASSWORD).status_code == 401

    def test_signs_out_other_sessions_but_keeps_this_one(
        self, client: TestClient, user: User
    ) -> None:
        other_device = auth_headers(client, user.email)
        this_device = auth_headers(client, user.email)

        response = change_password(client, this_device)
        new_token = {"Authorization": f"Bearer {response.json()['access_token']}"}

        signed_out = client.get(ME_URL, headers=other_device)
        assert signed_out.status_code == 401
        assert signed_out.json()["error"]["message"] == (
            "Your password was changed. Sign in again."
        )
        assert client.get(ME_URL, headers=this_device).status_code == 401
        assert client.get(ME_URL, headers=new_token).status_code == 200
        fresh_login = auth_headers(client, user.email, NEW_PASSWORD)
        assert client.get(ME_URL, headers=fresh_login).status_code == 200

    def test_leaves_other_users_signed_in(
        self, client: TestClient, user_factory: UserFactory, user: User
    ) -> None:
        other = user_factory(email="omar@example.com")
        others_session = auth_headers(client, other.email)

        change_password(client, auth_headers(client, user.email))

        assert client.get(ME_URL, headers=others_session).status_code == 200

    def test_refuses_a_wrong_current_password(
        self, client: TestClient, user: User
    ) -> None:
        headers = auth_headers(client, user.email)

        response = change_password(client, headers, current="Wr0ng-password")

        assert response.status_code == 400
        assert response.json()["error"] == {
            "code": "incorrect_password",
            "message": "Your current password is incorrect",
        }
        assert login(client, user.email, DEFAULT_PASSWORD).status_code == 200
        assert client.get(ME_URL, headers=headers).status_code == 200

    @pytest.mark.parametrize(
        ("new", "message"),
        [
            ("short1", "String should have at least 8 characters"),
            ("no-digits-here", "Password must contain at least one digit"),
            ("12345678", "Password must contain at least one letter"),
            (DEFAULT_PASSWORD, "New password must be different from the current one"),
        ],
    )
    def test_rejects_a_weak_or_unchanged_new_password(
        self, client: TestClient, user: User, new: str, message: str
    ) -> None:
        response = change_password(client, auth_headers(client, user.email), new=new)

        assert response.status_code == 422
        assert field_errors(response) == {"body.new_password": message}
        assert login(client, user.email, DEFAULT_PASSWORD).status_code == 200

    def test_requires_the_current_password(
        self, client: TestClient, user: User
    ) -> None:
        response = client.post(
            PASSWORD_URL,
            json={"new_password": NEW_PASSWORD},
            headers=auth_headers(client, user.email),
        )

        assert response.status_code == 422
        assert "body.current_password" in field_errors(response)

    def test_requires_sign_in(self, client: TestClient) -> None:
        response = change_password(client, {})

        assert response.status_code == 401

    def test_never_logs_or_echoes_passwords(
        self, client: TestClient, user: User, caplog: pytest.LogCaptureFixture
    ) -> None:
        headers = auth_headers(client, user.email)
        with caplog.at_level(logging.DEBUG):
            change_password(client, headers, current="Wr0ng-password")
            rejected = change_password(client, headers, new="weak")
            change_password(client, headers)

        logged = " ".join(
            f"{record.getMessage()} {record.__dict__}" for record in caplog.records
        )
        for secret in (DEFAULT_PASSWORD, NEW_PASSWORD, "Wr0ng-password"):
            assert secret not in logged
        assert "weak" not in rejected.text
        assert "Password changed" in logged


# --- Which tokens stay valid ------------------------------------------------------


def test_only_tokens_issued_under_the_current_password_are_accepted(
    db_session: Session, test_settings: Settings, user: User
) -> None:
    changed_at = datetime.now(UTC) + timedelta(microseconds=1)
    auth = AuthService(db_session, test_settings)
    before = auth.issue_token(user)
    accounts = AccountService(db_session, test_settings, clock=lambda: changed_at)

    issued_with_change = accounts.change_password(
        user,
        PasswordChange(current_password=DEFAULT_PASSWORD, new_password=NEW_PASSWORD),
    )
    after = auth.issue_token(user)

    assert password_version(user.password_changed_at) == password_version(changed_at)
    with pytest.raises(AuthenticationError):
        auth.get_user_from_token(before.access_token)
    for token in (issued_with_change, after):
        assert auth.get_user_from_token(token.access_token).id == user.id


def test_password_version_is_exact_and_ignores_the_missing_time_zone() -> None:
    moment = datetime(2026, 12, 30, 12, 0, 0, 1, tzinfo=UTC)

    assert password_version(None) is None
    assert password_version(moment) != password_version(
        moment - timedelta(microseconds=1)
    )
    assert password_version(moment.replace(tzinfo=None)) == password_version(moment)
