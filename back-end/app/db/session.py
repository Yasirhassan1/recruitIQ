from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import URL, Engine, create_engine, make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

POSTGRES_DRIVER = "postgresql+psycopg"
# Supabase and most hosts hand out plain "postgres://" or "postgresql://" URLs.
_BARE_POSTGRES_SCHEMES = {"postgres", "postgresql"}


def normalize_database_url(database_url: str) -> URL:
    """Pin bare Postgres URLs to the installed psycopg 3 driver."""
    url = make_url(database_url)
    if url.drivername in _BARE_POSTGRES_SCHEMES:
        url = url.set(drivername=POSTGRES_DRIVER)
    return url


def engine_connect_args(url: URL) -> dict[str, object]:
    # Supabase's transaction-mode pooler (port 6543) rejects server-side
    # prepared statements, so psycopg must never create them.
    if url.drivername == POSTGRES_DRIVER:
        return {"prepare_threshold": None}
    return {}


def build_engine(database_url: str) -> Engine:
    url = normalize_database_url(database_url)
    return create_engine(url, pool_pre_ping=True, connect_args=engine_connect_args(url))


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    engine = build_engine(get_settings().database_url.get_secret_value())
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, rolled back on error."""
    session = get_session_factory()()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
