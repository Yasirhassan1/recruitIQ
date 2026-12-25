import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.resume import ResumeFormat


class ResumeResponse(BaseModel):
    """A resume's metadata. The extracted text is never sent to clients."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    file_name: str
    file_format: ResumeFormat
    size_bytes: int
    uploaded_at: datetime = Field(validation_alias="created_at")


class DownloadLinkResponse(BaseModel):
    """A short-lived link that downloads a file straight from storage."""

    url: str
    expires_in: int = Field(description="Seconds until the link stops working")
