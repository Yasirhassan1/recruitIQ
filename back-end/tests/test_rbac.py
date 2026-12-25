from typing import Annotated

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.api.deps import require_roles
from app.models.user import User, UserRole
from tests.conftest import UserFactory
from tests.helpers import auth_headers

RECRUITER_ONLY_URL = "/test/recruiter-only"
ANY_ROLE_URL = "/test/any-role"


@pytest.fixture
def rbac_client(app: FastAPI) -> TestClient:
    """The app plus two throwaway routes guarded by `require_roles`."""

    @app.get(RECRUITER_ONLY_URL)
    def recruiter_only(
        user: Annotated[User, Depends(require_roles(UserRole.RECRUITER))],
    ) -> dict[str, str]:
        return {"role": user.role.value}

    @app.get(ANY_ROLE_URL)
    def any_role(
        user: Annotated[
            User, Depends(require_roles(UserRole.RECRUITER, UserRole.CANDIDATE))
        ],
    ) -> dict[str, str]:
        return {"role": user.role.value}

    return TestClient(app)


def test_recruiter_can_access_recruiter_route(
    rbac_client: TestClient, user_factory: UserFactory
) -> None:
    user = user_factory(role=UserRole.RECRUITER)

    response = rbac_client.get(
        RECRUITER_ONLY_URL, headers=auth_headers(rbac_client, user.email)
    )

    assert response.status_code == 200
    assert response.json() == {"role": "recruiter"}


def test_candidate_is_forbidden_from_recruiter_route(
    rbac_client: TestClient, user_factory: UserFactory
) -> None:
    user = user_factory(role=UserRole.CANDIDATE)

    response = rbac_client.get(
        RECRUITER_ONLY_URL, headers=auth_headers(rbac_client, user.email)
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "permission_denied"


def test_anonymous_gets_401_not_403(rbac_client: TestClient) -> None:
    assert rbac_client.get(RECRUITER_ONLY_URL).status_code == 401


@pytest.mark.parametrize("role", list(UserRole))
def test_multiple_allowed_roles(
    rbac_client: TestClient, user_factory: UserFactory, role: UserRole
) -> None:
    user = user_factory(role=role)

    response = rbac_client.get(
        ANY_ROLE_URL, headers=auth_headers(rbac_client, user.email)
    )

    assert response.status_code == 200


def test_require_roles_needs_at_least_one_role() -> None:
    with pytest.raises(ValueError):
        require_roles()
