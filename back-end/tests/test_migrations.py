"""Runs the real Alembic migrations against a throwaway SQLite file and checks
they produce exactly the schema the SQLAlchemy models describe."""

import logging
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from app.core.config import get_settings
from app.db.base import Base

BACKEND_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def alembic_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Config]:
    database_url = f"sqlite+pysqlite:///{(tmp_path / 'migrations.db').as_posix()}"
    monkeypatch.setenv("DATABASE_URL", database_url)
    get_settings.cache_clear()

    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    config.attributes["database_url"] = database_url
    yield config

    get_settings.cache_clear()


def test_upgrade_matches_models(alembic_config: Config) -> None:
    command.upgrade(alembic_config, "head")

    engine = create_engine(alembic_config.attributes["database_url"])
    try:
        with engine.connect() as connection:
            diff = compare_metadata(
                MigrationContext.configure(connection), Base.metadata
            )
    finally:
        engine.dispose()

    assert diff == []


def test_downgrade_removes_tables(alembic_config: Config) -> None:
    command.upgrade(alembic_config, "head")
    command.downgrade(alembic_config, "base")

    engine = create_engine(alembic_config.attributes["database_url"])
    try:
        tables = set(inspect(engine).get_table_names())
    finally:
        engine.dispose()

    assert {"users", "jobs", "applications", "resumes"}.isdisjoint(tables)


def _index_names(database_url: str) -> set[str]:
    engine = create_engine(database_url)
    try:
        return {index["name"] for index in inspect(engine).get_indexes("jobs")}
    finally:
        engine.dispose()


def test_published_jobs_index_migration_is_reversible(alembic_config: Config) -> None:
    database_url = alembic_config.attributes["database_url"]
    command.upgrade(alembic_config, "head")
    assert "ix_jobs_status_published_at" in _index_names(database_url)
    assert "ix_jobs_status" not in _index_names(database_url)

    command.downgrade(alembic_config, "0002_create_jobs")

    assert "ix_jobs_status" in _index_names(database_url)
    assert "ix_jobs_status_published_at" not in _index_names(database_url)


def test_resumes_migration_is_reversible(alembic_config: Config) -> None:
    database_url = alembic_config.attributes["database_url"]
    command.upgrade(alembic_config, "head")

    command.downgrade(alembic_config, "0004_create_applications")

    engine = create_engine(database_url)
    try:
        inspector = inspect(engine)
        columns = {column["name"] for column in inspector.get_columns("applications")}
        tables = set(inspector.get_table_names())
    finally:
        engine.dispose()
    assert "resume_id" not in columns
    assert "resumes" not in tables


def test_account_settings_migration_is_reversible(alembic_config: Config) -> None:
    database_url = alembic_config.attributes["database_url"]
    command.upgrade(alembic_config, "head")

    command.downgrade(alembic_config, "0006_add_ai_screening")

    engine = create_engine(database_url)
    try:
        inspector = inspect(engine)
        columns = {column["name"] for column in inspector.get_columns("users")}
        tables = set(inspector.get_table_names())
    finally:
        engine.dispose()
    assert "password_changed_at" not in columns
    assert "candidate_profiles" not in tables

    command.upgrade(alembic_config, "head")


def test_running_migrations_keeps_existing_loggers_enabled(
    alembic_config: Config,
) -> None:
    app_logger = logging.getLogger("app.services.resume_service")

    command.upgrade(alembic_config, "head")

    assert not app_logger.disabled
