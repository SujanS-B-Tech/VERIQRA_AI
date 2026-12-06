from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from app.models.governance import (
    VerificationStatus,
    FindingSeverity,
    FindingCategory,
    FindingStatus,
    ClaimClassification,
    RepairStatus,
    RepairType,
    ReviewStatus,
    VisualCheckStatus,
)


# --- Module 5: ClaimGuard AI Verification ---

class VerificationRunTriggerRequest(BaseModel):
    engine_mode: str = Field(default="deterministic", description="deterministic or hybrid_ai")


class VerificationFindingResponse(BaseModel):
    id: str
    run_id: str
    submission_id: str
    segment_id: Optional[str] = None
    category: FindingCategory
    severity: FindingSeverity
    status: FindingStatus
    claim_classification: ClaimClassification = ClaimClassification.REQUIRES_HUMAN_REVIEW
    title: str
    description: str
    matched_text: Optional[str] = None
    evidence_source_type: Optional[str] = None
    evidence_source_id: Optional[str] = None
    evidence_citation: Optional[str] = None
    confidence_score: float
    recommendation: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VerificationRunResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    triggered_by_id: Optional[str] = None
    engine_mode: str
    rule_engine_version: str = "1.0.0"
    ai_provider: str = "none"
    overall_status: VerificationStatus
    compliance_score: float
    total_findings: int
    verified_claims_count: int = 0
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    facts_checked: int
    terms_checked: int
    disclaimers_checked: int
    rules_checked: int
    evidence_snapshot_hash: str
    summary: Optional[str] = None
    duration_ms: int
    created_at: datetime
    findings: List[VerificationFindingResponse] = []

    model_config = ConfigDict(from_attributes=True)


# --- Module 6: Smart Brand Repair ---

class RepairSuggestionResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    run_id: str
    finding_id: str
    segment_id: Optional[str] = None
    repair_type: RepairType
    original_snippet: str
    proposed_snippet: str
    rationale: str
    evidence_citation: Optional[str] = None
    status: RepairStatus
    reviewed_by_id: Optional[str] = None
    applied_version_id: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RepairStatusUpdateRequest(BaseModel):
    status: RepairStatus
    proposed_snippet: Optional[str] = Field(None, min_length=1, max_length=10000)


class ManualRevisionRequest(BaseModel):
    raw_text: str = Field(..., min_length=1, max_length=250_000)
    change_summary: str = Field(default="Manual editorial revision", min_length=2, max_length=512)
    reverify: bool = True


class RepairApplyRequest(BaseModel):
    repair_ids: Optional[List[str]] = None
    reverify: bool = True


class RepairApplyResponse(BaseModel):
    submission_id: str
    applied_count: int
    new_version_number: int
    new_sha256_hash: str
    updated_raw_text: str
    verification_run: Optional[VerificationRunResponse] = None


# --- Module 7: Human Review & Approval ---

class SubmitForReviewRequest(BaseModel):
    verification_run_id: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=2000)


class ReviewDecisionActionRequest(BaseModel):
    decision: ReviewStatus
    decision_notes: str = Field(..., min_length=3, max_length=2000)
    verification_run_id: Optional[str] = None
    issue_passport_on_approve: bool = True


class ReviewDecisionResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    submission_title: Optional[str] = None
    submission_channel: Optional[str] = None
    submission_sha256: Optional[str] = None
    latest_compliance_score: Optional[float] = None
    verification_run_id: Optional[str] = None
    status: ReviewStatus
    submitted_by_id: Optional[str] = None
    submitted_by_name: Optional[str] = None
    reviewer_id: Optional[str] = None
    reviewer_name: Optional[str] = None
    decision_notes: Optional[str] = None
    decided_at: Optional[datetime] = None
    content_sha256_at_review: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Module 8: Version History & Audit Logs ---

class SubmissionVersionResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    version_number: int
    raw_text: str
    sha256_hash: str
    word_count: int
    char_count: int
    change_summary: str
    source_event: str
    created_by_id: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VersionDiffResponse(BaseModel):
    submission_id: str
    from_version: int
    to_version: int
    unified_diff: List[str]
    from_sha256: str
    to_sha256: str


class AuditLogResponse(BaseModel):
    id: str
    workspace_id: Optional[str] = None
    actor_id: Optional[str] = None
    actor_email: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    summary: str
    details: Optional[Dict[str, Any]] = None
    previous_hash: str
    entry_hash: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuditChainVerificationResponse(BaseModel):
    workspace_id: str
    total_entries: int
    is_valid: bool
    broken_entry_id: Optional[str] = None
    latest_hash: Optional[str] = None


# --- Module 9: SHA-256 Approval Passport ---

class IssuePassportRequest(BaseModel):
    expires_in_days: Optional[int] = Field(365, ge=1, le=3650)


class RevokePassportRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)


class ApprovalPassportResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    review_decision_id: Optional[str] = None
    verification_run_id: Optional[str] = None
    passport_number: str
    title: str
    channel: str
    version_number: int
    content_sha256: str
    evidence_snapshot_hash: str
    compliance_score: float
    issued_by_id: Optional[str] = None
    issued_by_name: str
    issued_at: datetime
    expires_at: Optional[datetime] = None
    is_revoked: bool
    revoked_reason: Optional[str] = None
    passport_hash: str
    signature_hmac: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PassportVerificationResponse(BaseModel):
    passport_id: str
    passport_number: str
    is_authentic: bool
    content_matches_current: bool
    is_revoked: bool
    is_expired: bool
    status_label: str
    checked_at: datetime
    passport: ApprovalPassportResponse


class PublicPassportVerifyRequest(BaseModel):
    identifier: str = Field(..., min_length=4, max_length=128, description="Passport Number or 64-char SHA-256 passport_hash")
    content_text: Optional[str] = Field(None, max_length=250_000, description="Optional content text to check against approved SHA-256 fingerprint")


class PublicPassportVerificationResponse(BaseModel):
    passport_number: str
    title: str
    channel: str
    version_number: int
    content_sha256: str
    evidence_snapshot_hash: str
    compliance_score: float
    issued_at: datetime
    expires_at: Optional[datetime] = None
    is_revoked: bool
    revoked_reason: Optional[str] = None
    passport_hash: str
    is_authentic: bool
    content_matches_current: bool
    supplied_content_matches: Optional[bool] = None
    status_label: str
    checked_at: datetime


# --- Module 10: Brand Intelligence Dashboard ---

class KeyCountItem(BaseModel):
    key: str
    count: int


class ChannelMetricItem(BaseModel):
    channel: str
    submissions: int
    avg_score: Optional[float] = None
    approved_count: int


class IntelligenceDashboardResponse(BaseModel):
    workspace_id: str
    workspace_name: str
    total_submissions: int
    verified_submissions: int
    avg_compliance_score: Optional[float] = None
    pass_rate_percent: float
    approved_submissions: int
    pending_review_count: int
    issued_passports_count: int
    total_repairs_applied: int
    fact_vault_health: Dict[str, int]
    findings_by_category: List[KeyCountItem]
    findings_by_severity: List[KeyCountItem]
    channel_metrics: List[ChannelMetricItem]
    recent_score_trend: List[Dict[str, Any]]
    top_flagged_titles: List[KeyCountItem]


# --- Module 11: Visual & Campaign Governance ---

class DominantColorItem(BaseModel):
    hex: str
    ratio: float
    closest_brand_hex: Optional[str] = None
    closest_brand_name: Optional[str] = None
    distance: Optional[float] = None
    is_aligned: bool = False


class VisualGovernanceCheckResponse(BaseModel):
    id: str
    workspace_id: str
    submission_id: str
    submission_title: Optional[str] = None
    checked_by_id: Optional[str] = None
    status: VisualCheckStatus
    visual_score: float
    image_width: int
    image_height: int
    aspect_ratio: str
    dominant_colors: List[DominantColorItem] = []
    matched_palette_colors: List[str] = []
    color_compliance_score: float
    contrast_ratio: float
    resolution_passed: bool
    findings: List[str] = []
    recommendations: List[str] = []
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CampaignSummaryItem(BaseModel):
    campaign_name: str
    submission_count: int
    channels: List[str]
    avg_compliance_score: Optional[float] = None
    approved_count: int
    passport_count: int
    visual_checks_count: int
    consistency_status: str
    notes: List[str]
