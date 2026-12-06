from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.governance import RepairStatus, ReviewStatus
from app.models.user import User
from app.schemas.governance import (
    ApprovalPassportResponse,
    AuditChainVerificationResponse,
    AuditLogResponse,
    CampaignSummaryItem,
    IntelligenceDashboardResponse,
    IssuePassportRequest,
    ManualRevisionRequest,
    PassportVerificationResponse,
    PublicPassportVerificationResponse,
    PublicPassportVerifyRequest,
    RepairApplyRequest,
    RepairApplyResponse,
    RepairStatusUpdateRequest,
    RepairSuggestionResponse,
    ReviewDecisionActionRequest,
    ReviewDecisionResponse,
    RevokePassportRequest,
    SubmissionVersionResponse,
    SubmitForReviewRequest,
    VerificationRunResponse,
    VerificationRunTriggerRequest,
    VersionDiffResponse,
    VisualGovernanceCheckResponse,
)
from app.services import (
    audit_service,
    claimguard_service,
    intelligence_service,
    passport_service,
    repair_service,
    review_service,
    visual_governance_service,
)

workspace_governance_router = APIRouter()
public_passport_router = APIRouter()


# --- Module 5: ClaimGuard AI Verification Engine ---

@workspace_governance_router.post(
    "/submissions/{submission_id}/verify",
    response_model=VerificationRunResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run ClaimGuard verification on a submission",
)
def trigger_claimguard_verification(
    workspace_id: str,
    submission_id: str,
    payload: VerificationRunTriggerRequest = VerificationRunTriggerRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationRunResponse:
    run = claimguard_service.run_verification(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
        engine_mode=payload.engine_mode,
    )
    return VerificationRunResponse.model_validate(run)


@workspace_governance_router.get(
    "/submissions/{submission_id}/verifications",
    response_model=List[VerificationRunResponse],
    summary="List ClaimGuard verification runs for a submission",
)
def list_submission_verifications(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[VerificationRunResponse]:
    runs = claimguard_service.list_submission_verifications(db, workspace_id, submission_id, current_user)
    return [VerificationRunResponse.model_validate(r) for r in runs]


@workspace_governance_router.get(
    "/verifications/{run_id}",
    response_model=VerificationRunResponse,
    summary="Retrieve a specific ClaimGuard verification run",
)
def get_verification_run(
    workspace_id: str,
    run_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationRunResponse:
    run = claimguard_service.get_verification_run(db, workspace_id, run_id, current_user)
    return VerificationRunResponse.model_validate(run)


# --- Module 6: Smart Brand Repair ---

@workspace_governance_router.post(
    "/verifications/{run_id}/repairs/generate",
    response_model=List[RepairSuggestionResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Generate evidence-backed Smart Brand Repairs",
)
def generate_repairs(
    workspace_id: str,
    run_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[RepairSuggestionResponse]:
    repairs = repair_service.generate_repairs_for_run(db, workspace_id, run_id, current_user)
    return [RepairSuggestionResponse.model_validate(r) for r in repairs]


@workspace_governance_router.get(
    "/submissions/{submission_id}/repairs",
    response_model=List[RepairSuggestionResponse],
    summary="List Smart Brand Repair proposals for a submission",
)
def list_repairs(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[RepairSuggestionResponse]:
    repairs = repair_service.list_submission_repairs(db, workspace_id, submission_id, current_user)
    return [RepairSuggestionResponse.model_validate(r) for r in repairs]


@workspace_governance_router.patch(
    "/repairs/{repair_id}",
    response_model=RepairSuggestionResponse,
    summary="Accept, reject, or manually edit a Smart Brand Repair proposal",
)
def update_repair_status(
    workspace_id: str,
    repair_id: str,
    payload: RepairStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RepairSuggestionResponse:
    repair = repair_service.update_repair_status(
        db,
        workspace_id,
        repair_id,
        payload.status,
        current_user,
        proposed_snippet=payload.proposed_snippet,
    )
    return RepairSuggestionResponse.model_validate(repair)


@workspace_governance_router.post(
    "/submissions/{submission_id}/revisions",
    response_model=RepairApplyResponse,
    summary="Save manually edited content as a new immutable version",
)
def save_manual_revision(
    workspace_id: str,
    submission_id: str,
    payload: ManualRevisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RepairApplyResponse:
    res = repair_service.save_manual_revision(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        raw_text=payload.raw_text,
        change_summary=payload.change_summary,
        current_user=current_user,
        reverify=payload.reverify,
    )
    return RepairApplyResponse(
        submission_id=res["submission_id"],
        applied_count=res["applied_count"],
        new_version_number=res["new_version_number"],
        new_sha256_hash=res["new_sha256_hash"],
        updated_raw_text=res["updated_raw_text"],
        verification_run=(
            VerificationRunResponse.model_validate(res["verification_run"])
            if res["verification_run"]
            else None
        ),
    )


@workspace_governance_router.post(
    "/submissions/{submission_id}/repairs/apply",
    response_model=RepairApplyResponse,
    summary="Apply accepted or selected Smart Brand Repairs",
)
def apply_repairs(
    workspace_id: str,
    submission_id: str,
    payload: RepairApplyRequest = RepairApplyRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RepairApplyResponse:
    res = repair_service.apply_repairs(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
        repair_ids=payload.repair_ids,
        reverify=payload.reverify,
    )
    return RepairApplyResponse(
        submission_id=res["submission_id"],
        applied_count=res["applied_count"],
        new_version_number=res["new_version_number"],
        new_sha256_hash=res["new_sha256_hash"],
        updated_raw_text=res["updated_raw_text"],
        verification_run=(
            VerificationRunResponse.model_validate(res["verification_run"])
            if res["verification_run"]
            else None
        ),
    )


# --- Module 7: Human Review & Approval Workflow ---

@workspace_governance_router.get(
    "/reviews",
    response_model=List[ReviewDecisionResponse],
    summary="List workspace human review queue and decisions",
)
def list_reviews(
    workspace_id: str,
    status_filter: Optional[ReviewStatus] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ReviewDecisionResponse]:
    reviews = review_service.list_workspace_reviews(db, workspace_id, current_user, status_filter=status_filter)
    return [review_service.serialize_review(db, r) for r in reviews]


@workspace_governance_router.post(
    "/submissions/{submission_id}/submit-review",
    response_model=ReviewDecisionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit content to human editorial review queue",
)
def submit_for_review(
    workspace_id: str,
    submission_id: str,
    payload: SubmitForReviewRequest = SubmitForReviewRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReviewDecisionResponse:
    rev = review_service.submit_for_review(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
        verification_run_id=payload.verification_run_id,
        notes=payload.notes,
    )
    return review_service.serialize_review(db, rev)


@workspace_governance_router.post(
    "/submissions/{submission_id}/review",
    response_model=ReviewDecisionResponse,
    summary="Record human reviewer decision (approve, request changes, reject)",
)
def record_review_decision(
    workspace_id: str,
    submission_id: str,
    payload: ReviewDecisionActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReviewDecisionResponse:
    rev = review_service.record_review_decision(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        decision_status=payload.decision,
        decision_notes=payload.decision_notes,
        current_user=current_user,
        verification_run_id=payload.verification_run_id,
        issue_passport_on_approve=payload.issue_passport_on_approve,
    )
    return review_service.serialize_review(db, rev)


# --- Module 8: Version History & Audit Logs ---

@workspace_governance_router.get(
    "/submissions/{submission_id}/versions",
    response_model=List[SubmissionVersionResponse],
    summary="List immutable version history for a submission",
)
def list_submission_versions(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SubmissionVersionResponse]:
    versions = audit_service.list_submission_versions(db, workspace_id, submission_id, current_user)
    results = []
    for v in versions:
        dto = SubmissionVersionResponse.model_validate(v)
        dto.created_by_name = v.created_by.full_name if v.created_by else None
        results.append(dto)
    return results


@workspace_governance_router.get(
    "/submissions/{submission_id}/versions/diff",
    response_model=VersionDiffResponse,
    summary="Compute unified diff between two submission versions",
)
def diff_submission_versions(
    workspace_id: str,
    submission_id: str,
    from_version: int = Query(..., ge=1),
    to_version: int = Query(..., ge=1),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VersionDiffResponse:
    diff = audit_service.diff_submission_versions(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        from_version=from_version,
        to_version=to_version,
        current_user=current_user,
    )
    return VersionDiffResponse(**diff)


@workspace_governance_router.get(
    "/audit-logs",
    response_model=List[AuditLogResponse],
    summary="List workspace hash-chained immutable audit logs",
)
def list_audit_logs(
    workspace_id: str,
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[AuditLogResponse]:
    logs = audit_service.list_workspace_audit_logs(
        db=db,
        workspace_id=workspace_id,
        current_user=current_user,
        action=action,
        entity_type=entity_type,
        limit=limit,
    )
    return [AuditLogResponse.model_validate(entry) for entry in logs]


@workspace_governance_router.get(
    "/audit-logs/verify-chain",
    response_model=AuditChainVerificationResponse,
    summary="Verify cryptographic SHA-256 hash chain integrity of audit ledger",
)
def verify_audit_chain(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuditChainVerificationResponse:
    res = audit_service.verify_audit_chain(db, workspace_id, current_user)
    return AuditChainVerificationResponse(**res)


# --- Module 9: SHA-256 Approval Passports ---

@workspace_governance_router.get(
    "/passports",
    response_model=List[ApprovalPassportResponse],
    summary="List issued SHA-256 Approval Passports in workspace",
)
def list_passports(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ApprovalPassportResponse]:
    passports = passport_service.list_workspace_passports(db, workspace_id, current_user)
    return [ApprovalPassportResponse.model_validate(p) for p in passports]


@workspace_governance_router.post(
    "/submissions/{submission_id}/passport",
    response_model=ApprovalPassportResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Issue SHA-256 Approval Passport for an approved submission",
)
def issue_passport(
    workspace_id: str,
    submission_id: str,
    payload: IssuePassportRequest = IssuePassportRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalPassportResponse:
    passport = passport_service.issue_approval_passport(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
        expires_in_days=payload.expires_in_days,
    )
    return ApprovalPassportResponse.model_validate(passport)


@workspace_governance_router.get(
    "/passports/{passport_id}/verify",
    response_model=PassportVerificationResponse,
    summary="Verify cryptographic authenticity & tamper state of an Approval Passport",
)
def verify_workspace_passport(
    workspace_id: str,
    passport_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PassportVerificationResponse:
    res = passport_service.verify_workspace_passport(db, workspace_id, passport_id, current_user)
    return PassportVerificationResponse(
        **{k: v for k, v in res.items() if k != "passport"},
        passport=ApprovalPassportResponse.model_validate(res["passport"]),
    )


@workspace_governance_router.post(
    "/passports/{passport_id}/revoke",
    response_model=ApprovalPassportResponse,
    summary="Revoke an issued Approval Passport",
)
def revoke_passport(
    workspace_id: str,
    passport_id: str,
    payload: RevokePassportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovalPassportResponse:
    passport = passport_service.revoke_passport(db, workspace_id, passport_id, payload.reason, current_user)
    return ApprovalPassportResponse.model_validate(passport)


@public_passport_router.get(
    "/verify/{passport_hash}",
    response_model=PassportVerificationResponse,
    summary="Verify Approval Passport authenticity by cryptographic passport hash",
)
def verify_passport_by_hash(
    passport_hash: str,
    db: Session = Depends(get_db),
) -> PassportVerificationResponse:
    res = passport_service.verify_passport_by_hash(db, passport_hash)
    return PassportVerificationResponse(
        **{k: v for k, v in res.items() if k != "passport"},
        passport=ApprovalPassportResponse.model_validate(res["passport"]),
    )


@public_passport_router.post(
    "/verify",
    response_model=PublicPassportVerificationResponse,
    summary="Public-safe verification of Approval Passport by ID or hash and optional content text",
)
def verify_passport_public_endpoint(
    payload: PublicPassportVerifyRequest,
    db: Session = Depends(get_db),
) -> PublicPassportVerificationResponse:
    res = passport_service.verify_passport_public(
        db=db,
        identifier=payload.identifier,
        content_text=payload.content_text,
    )
    return PublicPassportVerificationResponse(**res)


# --- Module 10: Brand Intelligence Dashboard ---

@workspace_governance_router.get(
    "/intelligence",
    response_model=IntelligenceDashboardResponse,
    summary="Retrieve live workspace brand intelligence metrics and compliance trends",
)
def get_workspace_intelligence(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IntelligenceDashboardResponse:
    return intelligence_service.get_workspace_intelligence(db, workspace_id, current_user)


# --- Module 11: Advanced Visual & Campaign Governance ---

@workspace_governance_router.get(
    "/visual-checks",
    response_model=List[VisualGovernanceCheckResponse],
    summary="List visual governance inspections in workspace",
)
def list_visual_checks(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[VisualGovernanceCheckResponse]:
    checks = visual_governance_service.list_visual_checks(db, workspace_id, current_user)
    return [visual_governance_service.serialize_visual_check(db, c) for c in checks]


@workspace_governance_router.post(
    "/submissions/{submission_id}/visual-check",
    response_model=VisualGovernanceCheckResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run visual color, resolution, and contrast governance check on an image submission",
)
def run_visual_check(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VisualGovernanceCheckResponse:
    check = visual_governance_service.run_visual_governance_check(db, workspace_id, submission_id, current_user)
    return visual_governance_service.serialize_visual_check(db, check)


@workspace_governance_router.get(
    "/campaigns",
    response_model=List[CampaignSummaryItem],
    summary="Inspect cross-channel campaign governance summary",
)
def list_campaign_governance(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[CampaignSummaryItem]:
    return visual_governance_service.get_campaign_governance_summary(db, workspace_id, current_user)
