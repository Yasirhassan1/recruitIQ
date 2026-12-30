import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.security import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from tests.conftest import TEST_JWT_SECRET

ALGORITHM = "HS256"
ONE_HOUR = timedelta(hours=1)


def _token(**overrides: object) -> str:
    kwargs: dict[str, object] = {
        "user_id": uuid.uuid4(),
        "role": "candidate",
        "secret_key": TEST_JWT_SECRET,
        "algorithm": ALGORITHM,
        "expires_delta": ONE_HOUR,
    }
    kwargs.update(overrides)
    return create_access_token(**kwargs)  # type: ignore[arg-type]


def _decode(token: str, secret: str = TEST_JWT_SECRET):
    return decode_access_token(token, secret_key=secret, algorithm=ALGORITHM)


class TestPasswordHashing:
    def test_hash_is_not_the_plain_password(self) -> None:
        hashed = hash_password("Secret123")

        assert hashed != "Secret123"
        assert hashed.startswith("$argon2id$")

    def test_same_password_produces_different_hashes(self) -> None:
        assert hash_password("Secret123") != hash_password("Secret123")

    def test_correct_password_verifies(self) -> None:
        assert verify_password("Secret123", hash_password("Secret123"))

    def test_wrong_password_does_not_verify(self) -> None:
        assert not verify_password("Secret124", hash_password("Secret123"))


class TestAccessToken:
    def test_round_trip_preserves_user_and_role(self) -> None:
        user_id = uuid.uuid4()

        payload = _decode(_token(user_id=user_id, role="recruiter"))

        assert payload.user_id == user_id
        assert payload.role == "recruiter"

    def test_expired_token_is_rejected(self) -> None:
        issued_long_ago = datetime.now(UTC) - timedelta(hours=2)
        token = _token(now=issued_long_ago)

        with pytest.raises(InvalidTokenError):
            _decode(token)

    def test_token_signed_with_other_secret_is_rejected(self) -> None:
        token = _token(secret_key="another-secret-key-that-is-32-chars-long!")

        with pytest.raises(InvalidTokenError):
            _decode(token)

    def test_tampered_token_is_rejected(self) -> None:
        header, payload, signature = _token().split(".")
        tampered = f"{header}.{payload}x.{signature}"

        with pytest.raises(InvalidTokenError):
            _decode(tampered)

    def test_garbage_is_rejected(self) -> None:
        with pytest.raises(InvalidTokenError):
            _decode("not-a-jwt")

    def test_unsigned_none_algorithm_token_is_rejected(self) -> None:
        claims = {"sub": str(uuid.uuid4()), "type": "access", "iat": 0, "exp": 2**31}
        unsigned = jwt.encode(claims, key=None, algorithm="none")

        with pytest.raises(InvalidTokenError):
            _decode(unsigned)

    def test_wrong_token_type_is_rejected(self) -> None:
        now = datetime.now(UTC)
        claims = {
            "sub": str(uuid.uuid4()),
            "type": "refresh",
            "iat": now,
            "exp": now + ONE_HOUR,
        }
        token = jwt.encode(claims, TEST_JWT_SECRET, algorithm=ALGORITHM)

        with pytest.raises(InvalidTokenError, match="Wrong token type"):
            _decode(token)

    def test_non_uuid_subject_is_rejected(self) -> None:
        now = datetime.now(UTC)
        claims = {"sub": "42", "type": "access", "iat": now, "exp": now + ONE_HOUR}
        token = jwt.encode(claims, TEST_JWT_SECRET, algorithm=ALGORITHM)

        with pytest.raises(InvalidTokenError, match="subject"):
            _decode(token)

    def test_password_version_round_trips(self) -> None:
        assert _decode(_token()).password_version is None
        assert _decode(
            _token(password_version=1_798_000_000_000_001)
        ).password_version == (1_798_000_000_000_001)

    @pytest.mark.parametrize("version", ["1798000000", 1.5, True, [1]])
    def test_non_integer_password_version_is_rejected(self, version: object) -> None:
        now = datetime.now(UTC)
        claims = {
            "sub": str(uuid.uuid4()),
            "type": "access",
            "iat": now,
            "exp": now + ONE_HOUR,
            "pwv": version,
        }
        token = jwt.encode(claims, TEST_JWT_SECRET, algorithm=ALGORITHM)

        with pytest.raises(InvalidTokenError, match="password version"):
            _decode(token)

    @pytest.mark.parametrize("missing_claim", ["sub", "exp", "iat", "type"])
    def test_missing_required_claim_is_rejected(self, missing_claim: str) -> None:
        now = datetime.now(UTC)
        claims = {
            "sub": str(uuid.uuid4()),
            "type": "access",
            "iat": now,
            "exp": now + ONE_HOUR,
        }
        del claims[missing_claim]
        token = jwt.encode(claims, TEST_JWT_SECRET, algorithm=ALGORITHM)

        with pytest.raises(InvalidTokenError):
            _decode(token)
