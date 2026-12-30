import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

HEADLINE_MAX_LENGTH = 120
LOCATION_MAX_LENGTH = 120
PHONE_MAX_LENGTH = 30
URL_MAX_LENGTH = 300


class CandidateProfile(Base):
    """What a candidate tells recruiters about themselves, beyond the resume.
    Every field is optional; a candidate without a row has an empty profile."""

    __tablename__ = "candidate_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    headline: Mapped[str | None] = mapped_column(String(HEADLINE_MAX_LENGTH))
    location: Mapped[str | None] = mapped_column(String(LOCATION_MAX_LENGTH))
    phone: Mapped[str | None] = mapped_column(String(PHONE_MAX_LENGTH))
    linkedin_url: Mapped[str | None] = mapped_column(String(URL_MAX_LENGTH))
    website_url: Mapped[str | None] = mapped_column(String(URL_MAX_LENGTH))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
