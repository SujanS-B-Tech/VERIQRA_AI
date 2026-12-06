from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session, joinedload

from app.core.errors import BadRequestError, ForbiddenError, ResourceNotFoundError
from app.core.security import generate_sha256_fingerprint
from app.models.governance import ReviewDecision, ReviewStatus, VerificationRun
from app.models.submission import ContentSubmission
from app.models.user import User, UserRole
from app.models.workspace import WorkspaceMember, WorkspaceRole
from app.schemas.governance import ReviewDecisionResponse
from app.services import audit_service, passport_service, workspace_service


def _ensure_human_reviewer(db: Session, workspace_id: str, user: User) -> None:
    if user.role in (UserRole.ADMIN, UserRole.BRAND_MANAGER, UserRole.REVIEWER):
        return
    membership = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user.id)
        .first()
    )
    if membership and membership.role in (WorkspaceRole.BRAND_MANAGER, WorkspaceRole.REVIEWER):
        return
    raise ForbiddenError("Human review decisions require Reviewer, Brand Manager, or Administrator role.")


def serialize_review(db: Session, rev: ReviewDecision) -> ReviewDecisionResponse:
    sub = db.query(ContentSubmission).filter(ContentSubmission.id == rev.submission_id).first()
    latest_run = (
        db.query(VerificationRun)
        .filter(VerificationRun.submission_id == rev.submission_id)
        .order_by(VerificationRun.created_at.desc())
        .first()
    )
    return ReviewDecisionResponse(
        id=rev.id,
        workspace_id=rev.workspace_id,
        submission_id=rev.submission_id,
        submission_title=sub.title if sub else None,
        submission_channel=sub.channel.value if sub else None,
        submission_sha256=sub.sha256_hash if sub else None,
        latest_compliance_score=latest_run.compliance_score if latest_run else None,
        verification_run_id=rev.verification_run_id or (latest_run.id if latest_run else None),
        status=rev.status,
        submitted_by_id=rev.submitted_by_id,
        submitted_by_name=rev.submitted_by.full_name if rev.submitted_by else None,
        reviewer_id=rev.reviewer_id,
        reviewer_name=rev.reviewer.full_name if rev.reviewer else None,
        decision_notes=rev.decision_notes,
        decided_at=rev.decided_at,
        content_sha256_at_review=rev.content_sha256_at_review,
        created_at=rev.created_at,
        updated_at=rev.updated_at,
    )


def submit_for_review(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
    verification_run_id: Optional[str] = None,
    notes: Optional[str] = None,
) -> ReviewDecision:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    audit_service.ensure_initial_submission_version(db, submission, current_user)

    if not verification_run_id:
        latest_run = (
            db.query(VerificationRun)
            .filter(VerificationRun.submission_id == submission.id, VerificationRun.workspace_id == workspace_id)
            .order_by(VerificationRun.created_at.desc())
            .first()
        )
        verification_run_id = latest_run.id if latest_run else None

    sha = submission.sha256_hash or generate_sha256_fingerprint(submission.raw_text or "")

    decision = ReviewDecision(
        workspace_id=workspace_id,
        submission_id=submission.id,
        verification_run_id=verification_run_id,
        status=ReviewStatus.PENDING_REVIEW,
        submitted_by_id=current_user.id,
        decision_notes=notes.strip() if notes else None,
        content_sha256_at_review=sha,
    )
    db.add(decision)
    db.flush()

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="review_submitted",
        entity_type="ReviewDecision",
        entity_id=decision.id,
        summary=f"Submitted '{submission.title}' to human editorial review queue.",
        details={"submission_id": submission.id, "verification_run_id": verification_run_id},
        commit=False,
    )
    db.commit()
    db.refresh(decision)
    return decision


def record_review_decision(
    db: Session,
    workspace_id: str,
    submission_id: str,
    decision_status: ReviewStatus,
    decision_notes: str,
    current_user: User,
    verification_run_id: Optional[str] = None,
    issue_passport_on_approve: bool = True,
) -> ReviewDecision:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    _ensure_human_reviewer(db, workspace_id, current_user)

    if decision_status not in (
        ReviewStatus.APPROVED,
        ReviewStatus.CHANGES_REQUESTED,
        ReviewStatus.REJECTED,
    ):
        raise BadRequestError("Review decision must be 'approved', 'changes_requested', or 'rejected'.")

    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    review = (
        db.query(ReviewDecision)
        .filter(ReviewDecision.workspace_id == workspace_id, ReviewDecision.submission_id == submission.id)
        .order_by(ReviewDecision.created_at.desc())
        .first()
    )
    sha = submission.sha256_hash or generate_sha256_fingerprint(submission.raw_text or "")
    now = datetime.now(timezone.utc)

    if review and review.status == ReviewStatus.PENDING_REVIEW:
        review.status = decision_status
        review.reviewer_id = current_user.id
        review.decision_notes = decision_notes.strip()
        review.decided_at = now
        review.content_sha256_at_review = sha
        if verification_run_id:
            review.verification_run_id = verification_run_id
    else:
        review = ReviewDecision(
            workspace_id=workspace_id,
            submission_id=submission.id,
            verification_run_id=verification_run_id,
            status=decision_status,
            submitted_by_id=submission.submitted_by_id,
            reviewer_id=current_user.id,
            decision_notes=decision_notes.strip(),
            decided_at=now,
            content_sha256_at_review=sha,
        )
        db.add(review)

    db.flush()

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action=f"review_{decision_status.value}",
        entity_type="ReviewDecision",
        entity_id=review.id,
        summary=f"Reviewer {current_user.full_name} marked '{submission.title}' as {decision_status.value}.",
        details={
            "submission_id": submission.id,
            "decision": decision_status.value,
            "notes": decision_notes.strip(),
        },
        commit=False,
    )

    if decision_status == ReviewStatus.APPROVED and issue_passport_on_approve:
        passport_service.issue_approval_passport(
            db=db,
            workspace_id=workspace_id,
            submission_id=submission.id,
            current_user=current_user,
            commit=False,
        )

    db.commit()
    db.refresh(review)
    return review


def list_workspace_reviews(
    db: Session,
    workspace_id: str,
    current_user: User,
    status_filter: Optional[ReviewStatus] = None,
) -> List[ReviewDecision]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    q = (
        db.query(ReviewDecision)
        .options(joinedload(ReviewDecision.submitted_by), joinedload(ReviewDecision.reviewer))
        .filter(ReviewDecision.workspace_id == workspace_id)
    )
    if status_filter:
        q = q.filter(ReviewDecision.status == status_filter)
    return q.order_by(ReviewDecision.updated_at.desc()).all()
