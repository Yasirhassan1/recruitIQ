from fastapi import FastAPI
from fastapi.testclient import TestClient

from tests.conftest import TEST_ALLOWED_ORIGIN

HEALTH_URL = "/api/v1/health"


def test_health_check_returns_ok(client: TestClient) -> None:
    response = client.get(HEALTH_URL)

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_route_returns_404_in_error_format(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {"error": {"code": "http_error", "message": "Not Found"}}


def test_unsupported_method_returns_405(client: TestClient) -> None:
    response = client.post(HEALTH_URL)

    assert response.status_code == 405
    assert response.json()["error"]["code"] == "http_error"


def test_unhandled_exception_returns_generic_500_without_internals(
    app: FastAPI,
) -> None:
    @app.get("/test/boom")
    def boom() -> None:
        raise RuntimeError("secret internal detail")

    client = TestClient(app, raise_server_exceptions=False)
    response = client.get("/test/boom")

    assert response.status_code == 500
    assert response.json() == {
        "error": {"code": "internal_error", "message": "An unexpected error occurred"}
    }
    assert "secret internal detail" not in response.text
    assert "Traceback" not in response.text


def test_server_error_keeps_cors_headers_for_allowed_origin(app: FastAPI) -> None:
    """Without this, browsers report a 500 as a misleading CORS failure."""

    @app.get("/test/db-down")
    def db_down() -> None:
        raise ConnectionError("database unreachable")

    client = TestClient(app, raise_server_exceptions=False)
    response = client.get("/test/db-down", headers={"Origin": TEST_ALLOWED_ORIGIN})

    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == TEST_ALLOWED_ORIGIN
    assert response.json()["error"]["code"] == "internal_error"


def test_server_error_does_not_grant_cors_to_unknown_origin(app: FastAPI) -> None:
    @app.get("/test/db-down")
    def db_down() -> None:
        raise ConnectionError("database unreachable")

    client = TestClient(app, raise_server_exceptions=False)
    response = client.get("/test/db-down", headers={"Origin": "http://evil.test"})

    assert response.status_code == 500
    assert "access-control-allow-origin" not in response.headers


def test_cors_preflight_allows_configured_origin(client: TestClient) -> None:
    response = client.options(
        HEALTH_URL,
        headers={
            "Origin": TEST_ALLOWED_ORIGIN,
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == TEST_ALLOWED_ORIGIN
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_preflight_rejects_unknown_origin(client: TestClient) -> None:
    response = client.options(
        HEALTH_URL,
        headers={
            "Origin": "http://evil.test",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_simple_request_from_unknown_origin_gets_no_cors_header(
    client: TestClient,
) -> None:
    response = client.get(HEALTH_URL, headers={"Origin": "http://evil.test"})

    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_openapi_documents_endpoints_and_bearer_security(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()

    assert schema["info"]["title"] == "RecruitIQ API"
    for path in (
        HEALTH_URL,
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/users/me",
    ):
        assert path in schema["paths"]
    oauth = schema["components"]["securitySchemes"]["OAuth2PasswordBearer"]
    assert oauth["flows"]["password"]["tokenUrl"] == "/api/v1/auth/login"
