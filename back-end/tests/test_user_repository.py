import uuid

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import UserRole
from app.repositories.user_repository import UserRepository, normalize_email


def _add(repo: UserRepository, email: str = "Jane@Example.com"):
    return repo.add(
        email=email,
        password_hash="hash",
        full_name="Jane Doe",
        role=UserRole.CANDIDATE,
    )


def test_normalize_email_trims_and_lowercases() -> None:
    assert normalize_email("  Jane.Doe@Example.COM ") == "jane.doe@example.com"


def test_add_stores_normalized_email_and_defaults(db_session: Session) -> None:
    repo = UserRepository(db_session)

    user = _add(repo)
    db_session.commit()
    db_session.refresh(user)

    assert isinstance(user.id, uuid.UUID)
    assert user.email == "jane@example.com"
    assert user.is_active is True
    assert user.created_at is not None


def test_get_by_email_is_case_insensitive(db_session: Session) -> None:
    repo = UserRepository(db_session)
    created = _add(repo)
    db_session.commit()

    assert repo.get_by_email("JANE@example.com") is created


def test_get_by_email_returns_none_for_unknown(db_session: Session) -> None:
    assert UserRepository(db_session).get_by_email("nobody@example.com") is None


def test_get_by_id(db_session: Session) -> None:
    repo = UserRepository(db_session)
    created = _add(repo)
    db_session.commit()

    assert repo.get_by_id(created.id) is created
    assert repo.get_by_id(uuid.uuid4()) is None


def test_database_enforces_unique_email(db_session: Session) -> None:
    repo = UserRepository(db_session)
    _add(repo, "jane@example.com")
    db_session.commit()

    with pytest.raises(IntegrityError):
        _add(repo, "JANE@example.com")
