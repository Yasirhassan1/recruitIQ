import pytest
from pydantic import ValidationError

from app.core.config import DEFAULT_CORS_ORIGINS, Settings, get_settings


def test_defaults_are_used_when_optional_values_are_absent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    monkeypatch.delenv("ACCESS_TOKEN_EXPIRE_MINUTES", raising=False)

    settings = Settings(_env_file=None)

    assert settings.cors_origins == DEFAULT_CORS_ORIGINS
    assert settings.jwt_algorithm == "HS256"
    assert settings.access_token_expire_minutes == 60


def test_cors_origins_are_parsed_from_comma_separated_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CORS_ORIGINS", " https://a.example , https://b.example ,")

    settings = Settings(_env_file=None)

    assert settings.cors_origins == ["https://a.example", "https://b.example"]


def test_default_cors_origins_are_not_shared_between_instances() -> None:
    first = Settings(_env_file=None)
    first.cors_origins.append("https://mutated.example")

    second = Settings(_env_file=None)

    assert "https://mutated.example" not in second.cors_origins


@pytest.mark.parametrize(
    "missing",
    ["DATABASE_URL", "JWT_SECRET_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_KEY"],
)
def test_required_secrets_must_be_provided(
    monkeypatch: pytest.MonkeyPatch, missing: str
) -> None:
    monkeypatch.delenv(missing)

    with pytest.raises(ValidationError, match=missing.lower()):
        Settings(_env_file=None)


def test_short_jwt_secret_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET_KEY", "too-short")

    with pytest.raises(ValidationError, match="at least 32 characters"):
        Settings(_env_file=None)


def test_non_positive_token_lifetime_is_rejected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ACCESS_TOKEN_EXPIRE_MINUTES", "0")

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_secrets_are_masked_in_repr() -> None:
    settings = Settings(_env_file=None)

    rendered = repr(settings)

    assert settings.jwt_secret_key.get_secret_value() not in rendered
    assert settings.supabase_service_key.get_secret_value() not in rendered
    assert settings.database_url.get_secret_value() not in rendered


def test_storage_defaults() -> None:
    settings = Settings(_env_file=None)

    assert settings.resume_bucket == "resumes"
    assert settings.storage_timeout_seconds == 20


def test_supabase_url_must_be_a_url(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", "not a url")

    with pytest.raises(ValidationError, match="supabase_url"):
        Settings(_env_file=None)


def test_get_settings_is_cached() -> None:
    assert get_settings() is get_settings()
