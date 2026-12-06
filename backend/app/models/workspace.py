import enum
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    Enum as SQLEnum,
    Integer,
    JSON,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin
from app.models.user import UserRole


# --- Enum Definitions ---

class WorkspaceRole(str, enum.Enum):
    BRAND_MANAGER = "brand_manager"
    CONTENT_CREATOR = "content_creator"
    REVIEWER = "reviewer"


class RuleCategory(str, enum.Enum):
    TONE = "tone"
    LANGUAGE = "language"
    MESSAGING = "messaging"
    TERMINOLOGY = "terminology"
    VISUAL_IDENTITY = "visual_identity"
    ACCESSIBILITY = "accessibility"


class RuleType(str, enum.Enum):
    MANDATORY = "mandatory"
    PROHIBITED = "prohibited"
    RECOMMENDED = "recommended"
    DISCOURAGED = "discouraged"


class RuleSeverity(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    ADVISORY = "advisory"


class FactStatus(str, enum.Enum):
    VERIFIED = "verified"
    PENDING_VERIFICATION = "pending_verification"
    EXPIRED = "expired"
    ARCHIVED = "archived"


class TermType(str, enum.Enum):
    APPROVED_TERM = "approved_term"
    PREFERRED_SPELLING = "preferred_spelling"
    PROHIBITED_WORD = "prohibited_word"
    REQUIRED_PHRASE = "required_phrase"


class DisclaimerType(str, enum.Enum):
    MANDATORY = "mandatory"
    PROMOTIONAL = "promotional"
    LEGAL_NOTICE = "legal_notice"
    CHANNEL_SPECIFIC = "channel_specific"


class AssetType(str, enum.Enum):
    LOGO = "logo"
    BRAND_IMAGE = "brand_image"
    COLOR_PALETTE = "color_palette"
    TYPOGRAPHY = "typography"
    PROMOTIONAL_ASSET = "promotional_asset"


# --- Database Models ---

class Workspace(Base, TimestampMixin):
    """
    Brand Workspace entity representing an individual brand or client organization.
    """
    __tablename__ = "workspaces"

    name = Column(String(255), nullable=False)
    slug = Column(String(255), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    industry = Column(String(100), nullable=False, default="General")
    website = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_by_id = Column(String(36), ForeignKey("users.id"), nullable=False)

    # Relationships
    members = relationship("WorkspaceMember", back_populates="workspace", cascade="all, delete-orphan")
    guidelines = relationship("BrandGuideline", back_populates="workspace", cascade="all, delete-orphan")
    facts = relationship("ApprovedFact", back_populates="workspace", cascade="all, delete-orphan")
    terms = relationship("TerminologyRule", back_populates="workspace", cascade="all, delete-orphan")
    disclaimers = relationship("Disclaimer", back_populates="workspace", cascade="all, delete-orphan")
    assets = relationship("BrandAsset", back_populates="workspace", cascade="all, delete-orphan")
    submissions = relationship("ContentSubmission", back_populates="workspace", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Workspace {self.name} ({self.slug})>"


class WorkspaceMember(Base, TimestampMixin):
    """
    Mapping between users and workspaces with workspace-specific governance roles.
    """
    __tablename__ = "workspace_members"
    __table_args__ = (
        UniqueConstraint("workspace_id", "user_id", name="uq_workspace_user"),
    )

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    role = Column(SQLEnum(WorkspaceRole), nullable=False, default=WorkspaceRole.CONTENT_CREATOR)

    workspace = relationship("Workspace", back_populates="members")
    user = relationship("User")

    def __repr__(self) -> str:
        return f"<WorkspaceMember ws={self.workspace_id} user={self.user_id} role={self.role}>"


class BrandGuideline(Base, TimestampMixin):
    """
    Brand guideline document containing structured editorial, tone, and visual rules.
    """
    __tablename__ = "brand_guidelines"

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    version = Column(String(50), nullable=False, default="1.0")
    is_active = Column(Boolean, default=True, nullable=False)
    effective_from = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    effective_to = Column(DateTime(timezone=True), nullable=True)
    created_by_id = Column(String(36), ForeignKey("users.id"), nullable=False)

    workspace = relationship("Workspace", back_populates="guidelines")
    rules = relationship("GuidelineRule", back_populates="guideline", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<BrandGuideline {self.name} v{self.version}>"


class GuidelineRule(Base, TimestampMixin):
    """
    Individual governance rule defining tone, language, visual, or accessibility requirements.
    """
    __tablename__ = "guideline_rules"

    guideline_id = Column(String(36), ForeignKey("brand_guidelines.id"), nullable=False, index=True)
    category = Column(SQLEnum(RuleCategory), nullable=False)
    rule_type = Column(SQLEnum(RuleType), nullable=False)
    severity = Column(SQLEnum(RuleSeverity), nullable=False, default=RuleSeverity.MEDIUM)
    title = Column(String(255), nullable=False)
    instruction = Column(Text, nullable=False)
    examples_positive = Column(Text, nullable=True)
    examples_negative = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    guideline = relationship("BrandGuideline", back_populates="rules")

    def __repr__(self) -> str:
        return f"<GuidelineRule {self.title} ({self.category.value}:{self.rule_type.value})>"


class ApprovedFact(Base, TimestampMixin):
    """
    Verified factual claim and source citation repository used by ClaimGuard AI.
    """
    __tablename__ = "approved_facts"

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    statement = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    source_name = Column(String(255), nullable=False)
    source_url_or_ref = Column(String(512), nullable=False)
    status = Column(SQLEnum(FactStatus), nullable=False, default=FactStatus.VERIFIED)
    last_verified_date = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    expiration_date = Column(DateTime(timezone=True), nullable=True)
    responsible_owner = Column(String(255), nullable=False)
    version = Column(String(50), nullable=False, default="1.0")
    created_by_id = Column(String(36), ForeignKey("users.id"), nullable=False)

    workspace = relationship("Workspace", back_populates="facts")

    def is_currently_valid(self) -> bool:
        """Determines if the fact is verified and not expired."""
        if self.status != FactStatus.VERIFIED:
            return False
        if self.expiration_date:
            exp = self.expiration_date
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < datetime.now(timezone.utc):
                return False
        return True

    def __repr__(self) -> str:
        return f"<ApprovedFact {self.title} ({self.status.value})>"


class TerminologyRule(Base, TimestampMixin):
    """
    Terminology rule defining preferred, prohibited, and context-specific brand terms.
    """
    __tablename__ = "terminology_rules"

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    term = Column(String(255), nullable=False)
    term_type = Column(SQLEnum(TermType), nullable=False)
    preferred_alternative = Column(String(255), nullable=True)
    context_notes = Column(Text, nullable=True)
    severity = Column(SQLEnum(RuleSeverity), nullable=False, default=RuleSeverity.HIGH)
    is_active = Column(Boolean, default=True, nullable=False)

    workspace = relationship("Workspace", back_populates="terms")

    def __repr__(self) -> str:
        return f"<TerminologyRule {self.term} ({self.term_type.value})>"


class Disclaimer(Base, TimestampMixin):
    """
    Required disclaimer, promotional note, or legal notice per marketing channel.
    """
    __tablename__ = "disclaimers"

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    disclaimer_type = Column(SQLEnum(DisclaimerType), nullable=False)
    statement = Column(Text, nullable=False)
    target_channels = Column(JSON, nullable=True)  # List of strings e.g. ["social", "landing_page"]
    effective_from = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    version = Column(String(50), nullable=False, default="1.0")
    is_active = Column(Boolean, default=True, nullable=False)

    workspace = relationship("Workspace", back_populates="disclaimers")

    def __repr__(self) -> str:
        return f"<Disclaimer {self.title} ({self.disclaimer_type.value})>"


class BrandAsset(Base, TimestampMixin):
    """
    Brand design asset, logo, color palette, or typography spec.
    """
    __tablename__ = "brand_assets"

    workspace_id = Column(String(36), ForeignKey("workspaces.id"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    asset_type = Column(SQLEnum(AssetType), nullable=False)
    file_url = Column(String(512), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_size_bytes = Column(Integer, nullable=False, default=0)
    mime_type = Column(String(100), nullable=False, default="application/octet-stream")
    meta_data = Column(JSON, nullable=True)  # e.g., palette hexes: {"primary": "#183B2B", "accent": "#C87D55"}
    uploaded_by_id = Column(String(36), ForeignKey("users.id"), nullable=False)

    workspace = relationship("Workspace", back_populates="assets")

    def __repr__(self) -> str:
        return f"<BrandAsset {self.name} ({self.asset_type.value})>"

