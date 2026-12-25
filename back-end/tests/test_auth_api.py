import pytest
from fastapi.testclient import TestClient

from tests.conftest import DEFAULT_PASSWORD, UserFactory
from tests.helpers import REGISTER_URL, login

VALID_PAYLOAD = {
    "email": "Jane@Example.com",
    "password": DEFAULT_PASSWORD,
    "full_name": "  Jane Doe  ",
    "role": "candidate",
}


def _payload(**overrides: object) -> dict[str, object]:
    return {**VALID_PAYLOAD, **overrides}


class TestRegister:
    def test_returns_201_and_public_user_fields(self, client: TestClient) -> None:
        response = client.post(REGISTER_URL, json=VALID_PAYLOAD)

        assert response.status_code == 201
        body = response.json()
        assert body["email"] == "jane@example.com"
        assert body["full_name"] == "Jane Doe"
        assert body["role"] == "candidate"
        assert body["is_active"] is True
        assert set(body) == {
            "id",
            "email",
            "full_name",
            "role",
            "is_active",
            "created_at",
        }

    def test_never_returns_password_or_hash(self, client: TestClient) -> None:
        response = client.post(REGISTER_URL, json=VALID_PAYLOAD)

        assert DEFAULT_PASSWORD not in response.text
        assert "password" not in response.text

    def test_recruiter_can_register(self, client: TestClient) -> None:
        response = client.post(REGISTER_URL, json=_payload(role="recruiter"))

        assert response.status_code == 201
        assert response.json()["role"] == "recruiter"

    def test_duplicate_email_returns_409(
        self, client: TestClient, user_factory: UserFactory
    ) -> None:
        user_factory(email="jane@example.com")

        response = client.post(REGISTER_URL, json=VALID_PAYLOAD)

        assert response.status_code == 409
        assert response.json()["error"]["code"] == "conflict"

    @pytest.mark.parametrize(
        ("overrides", "field"),
        [
            ({"email": "not-an-email"}, "body.email"),
            ({"password": "Sh0rt"}, "body.password"),
            ({"password": "onlyletters"}, "body.password"),
            ({"password": "1234567890"}, "body.password"),
            ({"password": "A1" * 65}, "body.password"),
            ({"full_name": "   "}, "body.full_name"),
            ({"full_name": "x" * 121}, "body.full_name"),
            ({"role": "admin"}, "body.role"),
            ({"is_active": False}, "body.is_active"),
        ],
    )
    def test_invalid_input_returns_422_with_field(
        self, client: TestClient, overrides: dict[str, object], field: str
    ) -> None:
        response = client.post(REGISTER_URL, json=_payload(**overrides))

        assert response.status_code == 422
        error = response.json()["error"]
        assert error["code"] == "validation_error"
        assert field in [detail["field"] for detail in error["details"]]

    @pytest.mark.parametrize("missing", ["email", "password", "full_name", "role"])
    def test_missing_field_returns_422(self, client: TestClient, missing: str) -> None:
        payload = dict(VALID_PAYLOAD)
        del payload[missing]

        response = client.post(REGISTER_URL, json=payload)

        assert response.status_code == 422

    def test_validation_error_does_not_echo_password(self, client: TestClient) -> None:
        secret = "leakyletters"

        response = client.post(REGISTER_URL, json=_payload(password=secret))

        assert response.status_code == 422
        assert secret not in response.text


class TestLogin:
    def test_valid_credentials_return_bearer_token(
        self, client: TestClient, user_factory: UserFactory
    ) -> None:
        user_factory()

        response = login(client, "JANE@example.com")

        assert response.status_code == 200
        body = response.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["expires_in"] == 3600

    def test_register_then_login(self, client: TestClient) -> None:
        client.post(REGISTER_URL, json=VALID_PAYLOAD)

        assert login(client, "jane@example.com").status_code == 200

    @pytest.mark.parametrize(
        ("email", "password"),
        [
            ("jane@example.com", "Wr0ngPassword"),
            ("ghost@example.com", DEFAULT_PASSWORD),
        ],
    )
    def test_bad_credentials_return_identical_401(
        self, client: TestClient, user_factory: UserFactory, email: str, password: str
    ) -> None:
        user_factory()

        response = login(client, email, password)

        assert response.status_code == 401
        assert response.headers["www-authenticate"] == "Bearer"
        assert response.json() == {
            "error": {
                "code": "not_authenticated",
                "message": "Incorrect email or password",
            }
        }

    def test_inactive_account_returns_403(
        self, client: TestClient, user_factory: UserFactory
    ) -> None:
        user_factory(is_active=False)

        response = login(client, "jane@example.com")

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "permission_denied"

    def test_missing_form_fields_return_422(self, client: TestClient) -> None:
        response = client.post("/api/v1/auth/login", data={})

        assert response.status_code == 422
