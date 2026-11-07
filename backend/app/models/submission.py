import enum
from sqlalchemy import Column, String, Integer, Text, Boolean, ForeignKey, Enum, JSON, DateTime
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin


# --- Enum Definitions ---

class SubmissionStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class SubmissionType(str, enum.Enum):
    DIRECT_TEXT = "direct_text"
    PDF = "pdf"
    DOCX = "docx"
    TXT = "txt"
    IMAGE = "image"


class ContentChannel(str, enum.Enum):
    WEBSITE = "website"
    SOCIAL_MEDIA = "social_media"
    PRESS_RELEASE = "press_release"
    EMAIL_NEWSLETTER = "email_newsletter"
    PRINT_COLLATERAL = "print_collateral"
    ADVERTISING = "advertising"
    PRODUCT_PACKAGING = "product_packaging"
    INTERNAL_DOCUMENT = "internal_document"
    OTHER = "other"


class SegmentType(str, enum.Enum):
    HEADING = "heading"
    PARAGRAPH = "paragraph"
    LIST_ITEM = "list_item"
    TABLE_ROW = "table_row"
    DISCLAIMER = "disclaimer"
    CAPTION = "caption"
    VISUAL_METADATA = "visual_metadata"


# --- Database Models ---

class ContentSubmission(Base, TimestampMixin):
    """
    Persisted entity representing a submitted brand asset or text document
    ingested for governance and preparation for ClaimGuard AI verification.
    """
    __tablename__ = "content_submissions"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submitted_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    title = Column(String(255), nullable=False)
    campaign_name = Column(String(255), nullable=True)
    channel = Column(Enum(ContentChannel), nullable=False, default=ContentChannel.WEBSITE)
    submission_type = Column(Enum(SubmissionType), nullable=False, default=SubmissionType.DIRECT_TEXT)
    status = Column(Enum(SubmissionStatus), nullable=False, default=SubmissionStatus.PENDING, index=True)

    # File storage references (kept securely on disk, never in memory/raw blobs)
    original_filename = Column(String(255), nullable=True)
    file_path = Column(String(512), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)
    mime_type = Column(String(128), nullable=True)
    sha256_hash = Column(String(64), nullable=True, index=True)

    # Extracted textual content
    raw_text = Column(Text, nullable=True)
    word_count = Column(Integer, nullable=False, default=0)
    char_count = Column(Integer, nullable=False, default=0)
    page_count = Column(Integer, nullable=False, default=1)

    # Extraction lifecycle telemetry & diagnostics
    extraction_error = Column(Text, nullable=True)
    extraction_metadata = Column(JSON, nullable=True)
    processed_at = Column(DateTime(timezone=True), nullable=True)
    processing_duration_ms = Column(Integer, nullable=True)

    # Relationships
    workspace = relationship("Workspace", back_populates="submissions")
    submitted_by = relationship("User")
    segments = relationship(
        "ContentSegment",
        back_populates="submission",
        cascade="all, delete-orphan",
        order_by="ContentSegment.segment_index",
    )

    def __repr__(self) -> str:
        return f"<ContentSubmission {self.title} ({self.status.value})>"


class ContentSegment(Base, TimestampMixin):
    """
    Discrete structural element (paragraph, heading, disclaimer, table row)
    extracted from a submission, establishing the sentence-level evidence chain
    for Module 5 ClaimGuard AI verification.
    """
    __tablename__ = "content_segments"

    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    segment_index = Column(Integer, nullable=False)
    page_number = Column(Integer, nullable=True)
    segment_type = Column(Enum(SegmentType), nullable=False, default=SegmentType.PARAGRAPH)
    segment_text = Column(Text, nullable=False)
    word_count = Column(Integer, nullable=False, default=0)
    char_count = Column(Integer, nullable=False, default=0)

    # Relationships
    submission = relationship("ContentSubmission", back_populates="segments")

    def __repr__(self) -> str:
        return f"<ContentSegment #{self.segment_index} ({self.segment_type.value}, p.{self.page_number})>"

