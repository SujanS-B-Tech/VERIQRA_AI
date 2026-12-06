from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, field_validator
from app.models.submission import (
    SubmissionStatus,
    SubmissionType,
    ContentChannel,
    SegmentType,
)


class ContentSubmissionCreateTextRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=255, description="Document or campaign title")
    campaign_name: Optional[str] = Field(None, max_length=255, description="Optional marketing or clinical campaign name")
    channel: ContentChannel = Field(default=ContentChannel.WEBSITE, description="Distribution or publication channel")
    raw_text: str = Field(..., min_length=1, max_length=250_000, description="Raw text content to be ingested and verified")

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        clean = v.strip()
        if len(clean) < 2:
            raise ValueError("Title must contain at least 2 non-whitespace characters.")
        return clean

    @field_validator("raw_text")
    @classmethod
    def validate_raw_text(cls, v: str) -> str:
        clean = v.strip()
        if not clean:
            raise ValueError("Submitted text content cannot be blank.")
        return clean

    model_config = ConfigDict(from_attributes=True)


class ContentSubmissionUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    campaign_name: Optional[str] = Field(None, max_length=255)
    channel: Optional[ContentChannel] = None

    model_config = ConfigDict(from_attributes=True)


class ContentSegmentResponse(BaseModel):
    id: str
    submission_id: str
    segment_index: int
    page_number: Optional[int] = None
    segment_type: SegmentType
    segment_text: str
    word_count: int
    char_count: int

    model_config = ConfigDict(from_attributes=True)


class ContentSubmissionListItemResponse(BaseModel):
    id: str
    workspace_id: str
    title: str
    campaign_name: Optional[str] = None
    channel: ContentChannel
    submission_type: SubmissionType
    status: SubmissionStatus
    original_filename: Optional[str] = None
    file_size_bytes: Optional[int] = None
    mime_type: Optional[str] = None
    sha256_hash: Optional[str] = None
    word_count: int
    char_count: int
    page_count: int
    segments_count: int
    has_error: bool
    submitted_by_id: Optional[str] = None
    submitted_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    processed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ContentSubmissionDetailResponse(ContentSubmissionListItemResponse):
    raw_text: Optional[str] = None
    extraction_error: Optional[str] = None
    extraction_metadata: Optional[Dict[str, Any]] = None
    processing_duration_ms: Optional[int] = None
    segments: List[ContentSegmentResponse] = []

    model_config = ConfigDict(from_attributes=True)


class ContentSubmissionListResponse(BaseModel):
    items: List[ContentSubmissionListItemResponse]
    total: int
    skip: int
    limit: int
    workspace_id: str

    model_config = ConfigDict(from_attributes=True)

