from fastapi.testclient import TestClient

from tests.conftest import DEFAULT_PASSWORD

LOGIN_URL = "/api/v1/auth/login"
REGISTER_URL = "/api/v1/auth/register"
ME_URL = "/api/v1/users/me"


def login(client: TestClient, email: str, password: str = DEFAULT_PASSWORD):
    return client.post(LOGIN_URL, data={"username": email, "password": password})


def auth_headers(
    client: TestClient, email: str, password: str = DEFAULT_PASSWORD
) -> dict[str, str]:
    response = login(client, email, password)
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
