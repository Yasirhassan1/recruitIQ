import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, enum_values


class ResumeFormat(enum.StrEnum):
    PDF = "pdf"
    DOCX = "docx"

    @property
    def media_type(self) -> str:
        return _MEDIA_TYPES[self]


_MEDIA_TYPES = {
    ResumeFormat.PDF: "application/pdf",
    ResumeFormat.DOCX: (
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ),
}


class Resume(Base):
    """An uploaded resume. The file is in object storage; its text is kept here."""

    __tablename__ = "resumes"
    __table_args__ = (
        Index("ix_resumes_candidate_id_created_at", "candidate_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )
    # As uploaded (sanitized); shown to people, never used as a storage path.
    file_name: Mapped[str] = mapped_column(String(255))
    file_format: Mapped[ResumeFormat] = mapped_column(
        Enum(ResumeFormat, name="resume_format", values_callable=enum_values)
    )
    size_bytes: Mapped[int] = mapped_column(Integer)
    storage_path: Mapped[str] = mapped_column(String(512), unique=True)
    # Input for AI parsing and matching. Sensitive: never log it.
    extracted_text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
