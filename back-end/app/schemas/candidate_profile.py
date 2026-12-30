import re
from datetime import datetime
from typing import Annotated
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

from app.models.candidate_profile import (
    HEADLINE_MAX_LENGTH,
    LOCATION_MAX_LENGTH,
    PHONE_MAX_LENGTH,
    URL_MAX_LENGTH,
)
from app.schemas.common import blank_to_none

PHONE_MIN_DIGITS = 7
# E.164 allows at most 15 digits.
PHONE_MAX_DIGITS = 15
_PHONE_CHARACTERS = re.compile(r"\+?[\d\s().-]+")
_LINKEDIN_HOST = "linkedin.com"


def _phone(value: str | None) -> str | None:
    if value is None:
        return None
    digits = sum(char.isdigit() for char in value)
    if (
        not _PHONE_CHARACTERS.fullmatch(value)
        or not PHONE_MIN_DIGITS <= digits <= PHONE_MAX_DIGITS
    ):
        raise ValueError(
            "Enter a phone number of 7 to 15 digits, optionally starting with +"
        )
    return value


def _web_address(value: str | None) -> str | None:
    """A full http(s) address. "example.com" is read as https://example.com."""
    if value is None:
        return None
    if "://" not in value:
        value = f"https://{value}"
    parts = urlsplit(value)
    if (
        parts.scheme not in {"http", "https"}
        or not parts.hostname
        or "." not in parts.hostname
        or any(char.isspace() for char in value)
    ):
        raise ValueError("Enter a valid web address")
    if len(value) > URL_MAX_LENGTH:
        raise ValueError(f"Web address must be at most {URL_MAX_LENGTH} characters")
    return value


def _linkedin(value: str | None) -> str | None:
    value = _web_address(value)
    if value is None:
        return None
    host = urlsplit(value).hostname or ""
    if host != _LINKEDIN_HOST and not host.endswith(f".{_LINKEDIN_HOST}"):
        raise ValueError("Enter a linkedin.com address")
    return value


def _text(max_length: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, max_length=max_length)


OptionalText = Annotated[
    str | None, _text(HEADLINE_MAX_LENGTH), AfterValidator(blank_to_none)
]
OptionalLocation = Annotated[
    str | None, _text(LOCATION_MAX_LENGTH), AfterValidator(blank_to_none)
]
OptionalPhone = Annotated[
    str | None,
    _text(PHONE_MAX_LENGTH),
    AfterValidator(blank_to_none),
    AfterValidator(_phone),
]
# The length is checked after "https://" may be added, in _web_address.
OptionalWebAddress = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True),
    AfterValidator(blank_to_none),
    AfterValidator(_web_address),
]
OptionalLinkedIn = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True),
    AfterValidator(blank_to_none),
    AfterValidator(_linkedin),
]


class CandidateProfileInput(BaseModel):
    """The whole profile; a field left out or blank is cleared."""

    model_config = ConfigDict(extra="forbid")

    headline: OptionalText = None
    location: OptionalLocation = None
    phone: OptionalPhone = None
    linkedin_url: OptionalLinkedIn = None
    website_url: OptionalWebAddress = None


class CandidateProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    headline: str | None = None
    location: str | None = None
    phone: str | None = None
    linkedin_url: str | None = None
    website_url: str | None = None
    updated_at: datetime | None = None
