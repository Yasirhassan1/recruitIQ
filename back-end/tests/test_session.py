import pytest

from app.db.session import (
    POSTGRES_DRIVER,
    build_engine,
    engine_connect_args,
    normalize_database_url,
)

SUPABASE_POOLER = "aws-0-eu-central-1.pooler.supabase.com:6543/postgres"


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_postgres_urls_use_psycopg_driver(scheme: str) -> None:
    url = normalize_database_url(f"{scheme}://user:secret@{SUPABASE_POOLER}")

    assert url.drivername == POSTGRES_DRIVER
    assert url.password == "secret"
    assert url.port == 6543


def test_non_postgres_urls_are_left_alone() -> None:
    url = normalize_database_url("sqlite+pysqlite:///:memory:")

    assert url.drivername == "sqlite+pysqlite"


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_postgres_disables_prepared_statements_for_pooler(scheme: str) -> None:
    url = normalize_database_url(f"{scheme}://user:secret@{SUPABASE_POOLER}")

    assert engine_connect_args(url) == {"prepare_threshold": None}


def test_sqlite_gets_no_postgres_options() -> None:
    url = normalize_database_url("sqlite+pysqlite:///:memory:")

    assert engine_connect_args(url) == {}


def test_build_engine_does_not_connect_eagerly() -> None:
    engine = build_engine(f"postgresql://user:secret@{SUPABASE_POOLER}")

    assert engine.dialect.driver == "psycopg"
    engine.dispose()
