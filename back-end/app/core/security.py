"""Password hashing and JWT access tokens. Pure functions, no database access."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

ACCESS_TOKEN_TYPE = "access"

_password_hash = PasswordHash.recommended()
# Verified against when the email is unknown, so a login takes the same time
# whether or not the account exists (prevents user enumeration by timing).
_DUMMY_HASH = _password_hash.hash("recruitiq-timing-equalizer")


class InvalidTokenError(Exception):
    """Raised when a token is malformed, expired, tampered with or of the wrong type."""


@dataclass(frozen=True, slots=True)
class TokenPayload:
    user_id: uuid.UUID
    role: str


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return _password_hash.verify(password, password_hash)


def verify_dummy_password(password: str) -> None:
    _password_hash.verify(password, _DUMMY_HASH)


def create_access_token(
    *,
    user_id: uuid.UUID,
    role: str,
    secret_key: str,
    algorithm: str,
    expires_delta: timedelta,
    now: datetime | None = None,
) -> str:
    issued_at = now or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "role": role,
        "type": ACCESS_TOKEN_TYPE,
        "iat": issued_at,
        "exp": issued_at + expires_delta,
    }
    return jwt.encode(claims, secret_key, algorithm=algorithm)


def decode_access_token(token: str, *, secret_key: str, algorithm: str) -> TokenPayload:
    try:
        claims = jwt.decode(
            token,
            secret_key,
            algorithms=[algorithm],
            options={"require": ["sub", "exp", "iat", "type"]},
        )
    except jwt.PyJWTError as exc:
        raise InvalidTokenError("Invalid or expired token") from exc

    if claims.get("type") != ACCESS_TOKEN_TYPE:
        raise InvalidTokenError("Wrong token type")

    try:
        user_id = uuid.UUID(claims["sub"])
    except (ValueError, TypeError) as exc:
        raise InvalidTokenError("Invalid subject claim") from exc

    return TokenPayload(user_id=user_id, role=str(claims.get("role", "")))
