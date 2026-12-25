from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.models.user import UserRole
from tests.conftest import TEST_JWT_SECRET, UserFactory
from tests.helpers import ME_URL, auth_headers


def test_me_returns_signed_in_user(
    client: TestClient, user_factory: UserFactory
) -> None:
    user = user_factory(role=UserRole.RECRUITER)

    response = client.get(ME_URL, headers=auth_headers(client, user.email))

    assert response.status_code == 200
    assert response.json()["id"] == str(user.id)
    assert response.json()["role"] == "recruiter"


def test_me_without_token_returns_401(client: TestClient) -> None:
    response = client.get(ME_URL)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["error"]["code"] == "not_authenticated"


@pytest.mark.parametrize(
    "header",
    ["Bearer not-a-token", "Basic dXNlcjpwYXNz", "Bearer "],
)
def test_me_with_bad_authorization_header_returns_401(
    client: TestClient, header: str
) -> None:
    response = client.get(ME_URL, headers={"Authorization": header})

    assert response.status_code == 401


def test_me_with_expired_token_returns_401(
    client: TestClient, user_factory: UserFactory
) -> None:
    user = user_factory()
    expired = create_access_token(
        user_id=user.id,
        role=user.role.value,
        secret_key=TEST_JWT_SECRET,
        algorithm="HS256",
        expires_delta=timedelta(seconds=-1),
    )

    response = client.get(ME_URL, headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401


def test_me_after_user_deleted_returns_401(
    client: TestClient, user_factory: UserFactory, db_session: Session
) -> None:
    user = user_factory()
    headers = auth_headers(client, user.email)
    db_session.delete(user)
    db_session.commit()

    assert client.get(ME_URL, headers=headers).status_code == 401


def test_me_after_user_deactivated_returns_403(
    client: TestClient, user_factory: UserFactory, db_session: Session
) -> None:
    user = user_factory()
    headers = auth_headers(client, user.email)
    user.is_active = False
    db_session.commit()

    assert client.get(ME_URL, headers=headers).status_code == 403
