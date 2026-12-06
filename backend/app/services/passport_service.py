import hashlib
import hmac
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import BadRequestError, ForbiddenError, ResourceNotFoundError
from app.core.security import generate_sha256_fingerprint
from app.models.governance import (
    ApprovalPassport,
    ReviewDecision,
    ReviewStatus,
    SubmissionVersion,
    VerificationRun,
)
from app.models.submission import ContentSubmission
from app.models.user import User, UserRole
from app.models.workspace import WorkspaceMember, WorkspaceRole
from app.services import audit_service, workspace_service


def _compute_passport_digests(
    passport_number: str,
    workspace_id: str,
    submission_id: str,
    content_sha256: str,
    evidence_snapshot_hash: str,
    version_number: int,
    issued_by_id: Optional[str],
    compliance_score: float,
) -> tuple[str, str]:
    payload = {
        "passport_number": passport_number,
        "workspace_id": workspace_id,
        "submission_id": submission_id,
        "content_sha256": content_sha256,
        "evidence_snapshot_hash": evidence_snapshot_hash,
        "version_number": version_number,
        "issued_by_id": issued_by_id,
        "compliance_score": compliance_score,
    }
    canonical = json.dumps(payload, sort_keys=True)
    passport_hash = generate_sha256_fingerprint(canonical)
    signature_hmac = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        passport_hash.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return passport_hash, signature_hmac


def _require_reviewer_authority(db: Session, workspace_id: str, user: User) -> None:
    if user.role in (UserRole.ADMIN, UserRole.BRAND_MANAGER, UserRole.REVIEWER):
        return
    membership = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user.id)
        .first()
    )
    if membership and membership.role in (WorkspaceRole.BRAND_MANAGER, WorkspaceRole.REVIEWER):
        return
    raise ForbiddenError("Only Reviewers, Brand Managers, or Administrators may issue or revoke Approval Passports.")


def issue_approval_passport(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
    expires_in_days: Optional[int] = 365,
    commit: bool = True,
) -> ApprovalPassport:
    """Issue a tamper-evident SHA-256 + HMAC Approval Passport for an approved submission."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    _require_reviewer_authority(db, workspace_id, current_user)

    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    latest_review = (
        db.query(ReviewDecision)
        .filter(ReviewDecision.workspace_id == workspace_id, ReviewDecision.submission_id == submission.id)
        .order_by(ReviewDecision.created_at.desc())
        .first()
    )
    if not latest_review or latest_review.status != ReviewStatus.APPROVED:
        raise BadRequestError("An Approval Passport can only be issued after human review approval.")

    latest_run = (
        db.query(VerificationRun)
        .filter(VerificationRun.workspace_id == workspace_id, VerificationRun.submission_id == submission.id)
        .order_by(VerificationRun.created_at.desc())
        .first()
    )
    latest_ver = (
        db.query(SubmissionVersion)
        .filter(SubmissionVersion.submission_id == submission.id)
        .order_by(SubmissionVersion.version_number.desc())
        .first()
    )

    version_num = latest_ver.version_number if latest_ver else 1
    content_sha = submission.sha256_hash or generate_sha256_fingerprint(submission.raw_text or "")
    evidence_hash = latest_run.evidence_snapshot_hash if latest_run else generate_sha256_fingerprint("no-verification-run")
    compliance_score = latest_run.compliance_score if latest_run else 100.0

    now = datetime.now(timezone.utc)
    passport_number = f"VQ-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
    passport_hash, signature_hmac = _compute_passport_digests(
        passport_number=passport_number,
        workspace_id=workspace_id,
        submission_id=submission.id,
        content_sha256=content_sha,
        evidence_snapshot_hash=evidence_hash,
        version_number=version_num,
        issued_by_id=current_user.id,
        compliance_score=compliance_score,
    )

    passport = ApprovalPassport(
        workspace_id=workspace_id,
        submission_id=submission.id,
        review_decision_id=latest_review.id,
        verification_run_id=latest_run.id if latest_run else None,
        passport_number=passport_number,
        title=submission.title,
        channel=submission.channel.value,
        version_number=version_num,
        content_sha256=content_sha,
        evidence_snapshot_hash=evidence_hash,
        compliance_score=compliance_score,
        issued_by_id=current_user.id,
        issued_by_name=current_user.full_name,
        issued_at=now,
        expires_at=now + timedelta(days=expires_in_days) if expires_in_days else None,
        is_revoked=False,
        passport_hash=passport_hash,
        signature_hmac=signature_hmac,
    )
    db.add(passport)
    db.flush()

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="passport_issued",
        entity_type="ApprovalPassport",
        entity_id=passport.id,
        summary=f"Issued SHA-256 Approval Passport {passport_number} for '{submission.title}'.",
        details={
            "submission_id": submission.id,
            "passport_number": passport_number,
            "passport_hash": passport_hash,
            "content_sha256": content_sha,
        },
        commit=False,
    )

    if commit:
        db.commit()
        db.refresh(passport)
    return passport


def list_workspace_passports(
    db: Session,
    workspace_id: str,
    current_user: User,
) -> List[ApprovalPassport]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    return (
        db.query(ApprovalPassport)
        .filter(ApprovalPassport.workspace_id == workspace_id)
        .order_by(ApprovalPassport.issued_at.desc())
        .all()
    )


def verify_passport_integrity(
    db: Session,
    passport: ApprovalPassport,
) -> Dict:
    """Recompute SHA-256 + HMAC digests and validate content match, expiry, and revocation."""
    expected_hash, expected_hmac = _compute_passport_digests(
        passport_number=passport.passport_number,
        workspace_id=passport.workspace_id,
        submission_id=passport.submission_id,
        content_sha256=passport.content_sha256,
        evidence_snapshot_hash=passport.evidence_snapshot_hash,
        version_number=passport.version_number,
        issued_by_id=passport.issued_by_id,
        compliance_score=passport.compliance_score,
    )
    is_authentic = (
        hmac.compare_digest(passport.passport_hash, expected_hash)
        and hmac.compare_digest(passport.signature_hmac, expected_hmac)
    )

    submission = db.query(ContentSubmission).filter(ContentSubmission.id == passport.submission_id).first()
    content_matches_current = bool(submission and submission.sha256_hash == passport.content_sha256)

    now = datetime.now(timezone.utc)
    is_expired = False
    if passport.expires_at:
        exp = passport.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        is_expired = exp < now

    if not is_authentic:
        status_label = "tampered"
    elif passport.is_revoked:
        status_label = "revoked"
    elif is_expired:
        status_label = "expired"
    elif not content_matches_current:
        status_label = "superseded"
    else:
        status_label = "valid"

    return {
        "passport_id": passport.id,
        "passport_number": passport.passport_number,
        "is_authentic": is_authentic,
        "content_matches_current": content_matches_current,
        "is_revoked": passport.is_revoked,
        "is_expired": is_expired,
        "status_label": status_label,
        "checked_at": now,
        "passport": passport,
    }


def verify_workspace_passport(
    db: Session,
    workspace_id: str,
    passport_id: str,
    current_user: User,
) -> Dict:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    passport = (
        db.query(ApprovalPassport)
        .filter(ApprovalPassport.id == passport_id, ApprovalPassport.workspace_id == workspace_id)
        .first()
    )
    if not passport:
        raise ResourceNotFoundError("ApprovalPassport", passport_id)
    return verify_passport_integrity(db, passport)


def verify_passport_by_hash(db: Session, passport_hash: str) -> Dict:
    passport = db.query(ApprovalPassport).filter(ApprovalPassport.passport_hash == passport_hash).first()
    if not passport:
        raise ResourceNotFoundError("ApprovalPassport", passport_hash)
    return verify_passport_integrity(db, passport)


def verify_passport_public(
    db: Session,
    identifier: str,
    content_text: Optional[str] = None,
) -> Dict:
    """Public-safe passport lookup by passport_number or passport_hash with optional content check."""
    clean_id = identifier.strip()
    passport = (
        db.query(ApprovalPassport)
        .filter(
            (ApprovalPassport.passport_hash == clean_id)
            | (ApprovalPassport.passport_number == clean_id)
        )
        .first()
    )
    if not passport:
        raise ResourceNotFoundError("ApprovalPassport", clean_id)

    base = verify_passport_integrity(db, passport)
    supplied_matches: Optional[bool] = None
    if content_text is not None and content_text.strip():
        supplied_sha = generate_sha256_fingerprint(content_text.strip())
        supplied_matches = hmac.compare_digest(supplied_sha, passport.content_sha256)

    return {
        "passport_number": passport.passport_number,
        "title": passport.title,
        "channel": passport.channel,
        "version_number": passport.version_number,
        "content_sha256": passport.content_sha256,
        "evidence_snapshot_hash": passport.evidence_snapshot_hash,
        "compliance_score": passport.compliance_score,
        "issued_at": passport.issued_at,
        "expires_at": passport.expires_at,
        "is_revoked": passport.is_revoked,
        "revoked_reason": passport.revoked_reason,
        "passport_hash": passport.passport_hash,
        "is_authentic": base["is_authentic"],
        "content_matches_current": base["content_matches_current"],
        "supplied_content_matches": supplied_matches,
        "status_label": base["status_label"],
        "checked_at": base["checked_at"],
    }


def revoke_passport(
    db: Session,
    workspace_id: str,
    passport_id: str,
    reason: str,
    current_user: User,
) -> ApprovalPassport:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    _require_reviewer_authority(db, workspace_id, current_user)

    passport = (
        db.query(ApprovalPassport)
        .filter(ApprovalPassport.id == passport_id, ApprovalPassport.workspace_id == workspace_id)
        .first()
    )
    if not passport:
        raise ResourceNotFoundError("ApprovalPassport", passport_id)

    passport.is_revoked = True
    passport.revoked_reason = reason.strip()

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="passport_revoked",
        entity_type="ApprovalPassport",
        entity_id=passport.id,
        summary=f"Revoked Approval Passport {passport.passport_number}: {reason.strip()}",
        details={"passport_number": passport.passport_number, "reason": reason.strip()},
        commit=False,
    )

    db.commit()
    db.refresh(passport)
    return passport
