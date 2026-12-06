import enum
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Enum as SQLEnum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin


# --- Enum Definitions ---

class VerificationStatus(str, enum.Enum):
    PENDING = "pending"
    PASSED = "passed"
    FLAGGED = "flagged"
    FAILED = "failed"


class FindingSeverity(str, enum.Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    ADVISORY = "advisory"


class FindingCategory(str, enum.Enum):
    FACT_CLAIM = "fact_claim"
    TERMINOLOGY = "terminology"
    DISCLAIMER = "disclaimer"
    GUIDELINE = "guideline"
    TONE = "tone"


class FindingStatus(str, enum.Enum):
    PASS = "pass"
    WARNING = "warning"
    FAIL = "fail"


class ClaimClassification(str, enum.Enum):
    VERIFIED = "VERIFIED"
    UNSUPPORTED = "UNSUPPORTED"
    CONTRADICTED = "CONTRADICTED"
    EXPIRED_EVIDENCE = "EXPIRED_EVIDENCE"
    REQUIRES_HUMAN_REVIEW = "REQUIRES_HUMAN_REVIEW"


class RepairStatus(str, enum.Enum):
    PROPOSED = "proposed"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    APPLIED = "applied"


class RepairType(str, enum.Enum):
    TERMINOLOGY_REPLACE = "terminology_replace"
    TRADEMARK_FIX = "trademark_fix"
    DISCLAIMER_APPEND = "disclaimer_append"
    CLAIM_ALIGNMENT = "claim_alignment"
    TONE_ADJUSTMENT = "tone_adjustment"


class ReviewStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING_REVIEW = "pending_review"
    CHANGES_REQUESTED = "changes_requested"
    APPROVED = "approved"
    REJECTED = "rejected"


class VisualCheckStatus(str, enum.Enum):
    PASSED = "passed"
    WARNING = "warning"
    FAILED = "failed"


# --- Module 5: ClaimGuard AI Verification ---

class VerificationRun(Base, TimestampMixin):
    """Persisted verification execution against a workspace's rules & evidence vault."""
    __tablename__ = "verification_runs"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    triggered_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    engine_mode = Column(String(50), nullable=False, default="deterministic")
    rule_engine_version = Column(String(32), nullable=False, default="1.0.0")
    ai_provider = Column(String(64), nullable=False, default="none")
    overall_status = Column(SQLEnum(VerificationStatus), nullable=False, default=VerificationStatus.PENDING, index=True)
    compliance_score = Column(Float, nullable=False, default=100.0)

    total_findings = Column(Integer, nullable=False, default=0)
    verified_claims_count = Column(Integer, nullable=False, default=0)
    critical_count = Column(Integer, nullable=False, default=0)
    high_count = Column(Integer, nullable=False, default=0)
    medium_count = Column(Integer, nullable=False, default=0)
    low_count = Column(Integer, nullable=False, default=0)

    facts_checked = Column(Integer, nullable=False, default=0)
    terms_checked = Column(Integer, nullable=False, default=0)
    disclaimers_checked = Column(Integer, nullable=False, default=0)
    rules_checked = Column(Integer, nullable=False, default=0)

    evidence_snapshot_hash = Column(String(64), nullable=False)
    summary = Column(Text, nullable=True)
    duration_ms = Column(Integer, nullable=False, default=0)

    findings = relationship(
        "VerificationFinding",
        back_populates="run",
        cascade="all, delete-orphan",
        order_by="VerificationFinding.created_at",
    )
    triggered_by = relationship("User")


class VerificationFinding(Base, TimestampMixin):
    """Individual claim, terminology, disclaimer, or guideline finding linked to evidence."""
    __tablename__ = "verification_findings"

    run_id = Column(String(36), ForeignKey("verification_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    segment_id = Column(String(36), ForeignKey("content_segments.id", ondelete="SET NULL"), nullable=True, index=True)

    category = Column(SQLEnum(FindingCategory), nullable=False, index=True)
    severity = Column(SQLEnum(FindingSeverity), nullable=False, index=True)
    status = Column(SQLEnum(FindingStatus), nullable=False, default=FindingStatus.WARNING)
    claim_classification = Column(
        SQLEnum(ClaimClassification),
        nullable=False,
        default=ClaimClassification.REQUIRES_HUMAN_REVIEW,
        index=True,
    )

    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    matched_text = Column(Text, nullable=True)

    evidence_source_type = Column(String(64), nullable=True)
    evidence_source_id = Column(String(36), nullable=True)
    evidence_citation = Column(Text, nullable=True)
    confidence_score = Column(Float, nullable=False, default=1.0)
    recommendation = Column(Text, nullable=True)

    run = relationship("VerificationRun", back_populates="findings")


# --- Module 6: Smart Brand Repair ---

class RepairSuggestion(Base, TimestampMixin):
    """Evidence-backed proposed edit generated for a verification finding."""
    __tablename__ = "repair_suggestions"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    run_id = Column(String(36), ForeignKey("verification_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    finding_id = Column(String(36), ForeignKey("verification_findings.id", ondelete="CASCADE"), nullable=False, index=True)
    segment_id = Column(String(36), ForeignKey("content_segments.id", ondelete="SET NULL"), nullable=True)

    repair_type = Column(SQLEnum(RepairType), nullable=False)
    original_snippet = Column(Text, nullable=False)
    proposed_snippet = Column(Text, nullable=False)
    rationale = Column(Text, nullable=False)
    evidence_citation = Column(Text, nullable=True)

    status = Column(SQLEnum(RepairStatus), nullable=False, default=RepairStatus.PROPOSED, index=True)
    reviewed_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    applied_version_id = Column(String(36), ForeignKey("submission_versions.id", ondelete="SET NULL"), nullable=True)


# --- Module 8: Version History & Immutable Audit Logs ---

class SubmissionVersion(Base, TimestampMixin):
    """Immutable content snapshot captured at ingestion, repair, or revision."""
    __tablename__ = "submission_versions"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False, default=1)
    raw_text = Column(Text, nullable=False)
    sha256_hash = Column(String(64), nullable=False, index=True)
    word_count = Column(Integer, nullable=False, default=0)
    char_count = Column(Integer, nullable=False, default=0)
    change_summary = Column(String(512), nullable=False)
    source_event = Column(String(64), nullable=False, default="initial_ingestion")
    created_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    created_by = relationship("User")


class AuditLog(Base, TimestampMixin):
    """Tamper-evident hash-chained audit ledger for workspace governance events."""
    __tablename__ = "audit_logs"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=True, index=True)
    actor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email = Column(String(255), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    entity_type = Column(String(100), nullable=False, index=True)
    entity_id = Column(String(36), nullable=True, index=True)
    summary = Column(Text, nullable=False)
    details = Column(JSON, nullable=True)
    previous_hash = Column(String(64), nullable=False)
    entry_hash = Column(String(64), nullable=False, index=True)


# --- Module 7: Human Review & Approval Workflow ---

class ReviewDecision(Base, TimestampMixin):
    """Human editorial review state and sign-off decision for a submission."""
    __tablename__ = "review_decisions"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    verification_run_id = Column(String(36), ForeignKey("verification_runs.id", ondelete="SET NULL"), nullable=True)

    status = Column(SQLEnum(ReviewStatus), nullable=False, default=ReviewStatus.PENDING_REVIEW, index=True)
    submitted_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decision_notes = Column(Text, nullable=True)
    decided_at = Column(DateTime(timezone=True), nullable=True)
    content_sha256_at_review = Column(String(64), nullable=False)

    submitted_by = relationship("User", foreign_keys=[submitted_by_id])
    reviewer = relationship("User", foreign_keys=[reviewer_id])


# --- Module 9: SHA-256 Approval Passport ---

class ApprovalPassport(Base, TimestampMixin):
    """Cryptographically fingerprinted and HMAC-signed approval certificate."""
    __tablename__ = "approval_passports"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    review_decision_id = Column(String(36), ForeignKey("review_decisions.id", ondelete="SET NULL"), nullable=True)
    verification_run_id = Column(String(36), ForeignKey("verification_runs.id", ondelete="SET NULL"), nullable=True)

    passport_number = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    channel = Column(String(64), nullable=False)
    version_number = Column(Integer, nullable=False, default=1)

    content_sha256 = Column(String(64), nullable=False, index=True)
    evidence_snapshot_hash = Column(String(64), nullable=False)
    compliance_score = Column(Float, nullable=False, default=100.0)

    issued_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    issued_by_name = Column(String(255), nullable=False)
    issued_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)

    is_revoked = Column(Boolean, nullable=False, default=False)
    revoked_reason = Column(Text, nullable=True)

    passport_hash = Column(String(64), unique=True, nullable=False, index=True)
    signature_hmac = Column(String(64), nullable=False)


# --- Module 11: Advanced Visual & Campaign Governance ---

class VisualGovernanceCheck(Base, TimestampMixin):
    """Deterministic visual compliance inspection against brand palettes and specs."""
    __tablename__ = "visual_governance_checks"

    workspace_id = Column(String(36), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False, index=True)
    submission_id = Column(String(36), ForeignKey("content_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    checked_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    status = Column(SQLEnum(VisualCheckStatus), nullable=False, default=VisualCheckStatus.PASSED, index=True)
    visual_score = Column(Float, nullable=False, default=100.0)
    image_width = Column(Integer, nullable=False, default=0)
    image_height = Column(Integer, nullable=False, default=0)
    aspect_ratio = Column(String(32), nullable=False, default="1:1")

    dominant_colors = Column(JSON, nullable=True)
    matched_palette_colors = Column(JSON, nullable=True)
    color_compliance_score = Column(Float, nullable=False, default=100.0)
    contrast_ratio = Column(Float, nullable=False, default=1.0)
    resolution_passed = Column(Boolean, nullable=False, default=True)
    findings = Column(JSON, nullable=True)
    recommendations = Column(JSON, nullable=True)
