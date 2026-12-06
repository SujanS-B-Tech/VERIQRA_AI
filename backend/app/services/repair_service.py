import re
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session, selectinload

from app.core.errors import BadRequestError, ResourceNotFoundError
from app.core.security import generate_sha256_fingerprint
from app.models.governance import (
    FindingCategory,
    FindingStatus,
    RepairStatus,
    RepairSuggestion,
    RepairType,
    VerificationFinding,
    VerificationRun,
)
from app.models.submission import ContentSegment, ContentSubmission
from app.models.user import User
from app.models.workspace import ApprovedFact, Disclaimer, TerminologyRule
from app.services import audit_service, claimguard_service, document_parser, workspace_service


def generate_repairs_for_run(
    db: Session,
    workspace_id: str,
    run_id: str,
    current_user: User,
) -> List[RepairSuggestion]:
    """Generate evidence-backed Smart Brand Repair proposals for a verification run."""
    run = claimguard_service.get_verification_run(db, workspace_id, run_id, current_user)
    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == run.submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", run.submission_id)

    # Clear previously unapplied proposed repairs for this run to stay idempotent
    db.query(RepairSuggestion).filter(
        RepairSuggestion.run_id == run.id,
        RepairSuggestion.status == RepairStatus.PROPOSED,
    ).delete()

    created: List[RepairSuggestion] = []
    for finding in run.findings:
        if finding.status == FindingStatus.PASS:
            continue
        suggestion = _build_repair_from_finding(db, workspace_id, submission, run, finding)
        if suggestion:
            db.add(suggestion)
            created.append(suggestion)

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="repairs_generated",
        entity_type="VerificationRun",
        entity_id=run.id,
        summary=f"Generated {len(created)} Smart Brand Repair proposals for '{submission.title}'.",
        details={"submission_id": submission.id, "repair_count": len(created)},
        commit=False,
    )

    db.commit()
    for s in created:
        db.refresh(s)
    return created


def _build_repair_from_finding(
    db: Session,
    workspace_id: str,
    submission: ContentSubmission,
    run: VerificationRun,
    finding: VerificationFinding,
) -> Optional[RepairSuggestion]:
    if finding.category == FindingCategory.TERMINOLOGY and finding.evidence_source_id:
        rule = db.query(TerminologyRule).filter(TerminologyRule.id == finding.evidence_source_id).first()
        if not rule:
            return None
        if finding.matched_text and rule.preferred_alternative:
            rtype = RepairType.TRADEMARK_FIX if "™" in rule.preferred_alternative else RepairType.TERMINOLOGY_REPLACE
            return RepairSuggestion(
                workspace_id=workspace_id,
                submission_id=submission.id,
                run_id=run.id,
                finding_id=finding.id,
                segment_id=finding.segment_id,
                repair_type=rtype,
                original_snippet=finding.matched_text,
                proposed_snippet=rule.preferred_alternative,
                rationale=finding.description,
                evidence_citation=finding.evidence_citation,
                status=RepairStatus.PROPOSED,
            )
        if finding.matched_text is None and rule.preferred_alternative or (finding.matched_text is None and rule.term):
            phrase = rule.preferred_alternative or rule.term
            return RepairSuggestion(
                workspace_id=workspace_id,
                submission_id=submission.id,
                run_id=run.id,
                finding_id=finding.id,
                segment_id=finding.segment_id,
                repair_type=RepairType.TERMINOLOGY_REPLACE,
                original_snippet="[Append at end of document]",
                proposed_snippet=phrase,
                rationale=finding.description,
                evidence_citation=finding.evidence_citation,
                status=RepairStatus.PROPOSED,
            )

    if finding.category == FindingCategory.DISCLAIMER and finding.evidence_source_id:
        disc = db.query(Disclaimer).filter(Disclaimer.id == finding.evidence_source_id).first()
        if disc:
            return RepairSuggestion(
                workspace_id=workspace_id,
                submission_id=submission.id,
                run_id=run.id,
                finding_id=finding.id,
                segment_id=finding.segment_id,
                repair_type=RepairType.DISCLAIMER_APPEND,
                original_snippet="[Append required legal disclaimer]",
                proposed_snippet=f"Disclaimer ({disc.title}): {disc.statement}",
                rationale=finding.description,
                evidence_citation=finding.evidence_citation,
                status=RepairStatus.PROPOSED,
            )

    if finding.category == FindingCategory.FACT_CLAIM and finding.evidence_source_id:
        fact = db.query(ApprovedFact).filter(ApprovedFact.id == finding.evidence_source_id).first()
        if fact and fact.is_currently_valid() and finding.matched_text:
            return RepairSuggestion(
                workspace_id=workspace_id,
                submission_id=submission.id,
                run_id=run.id,
                finding_id=finding.id,
                segment_id=finding.segment_id,
                repair_type=RepairType.CLAIM_ALIGNMENT,
                original_snippet=finding.matched_text,
                proposed_snippet=f"{fact.statement} [Source: {fact.source_name}, {fact.source_url_or_ref}]",
                rationale=finding.description,
                evidence_citation=finding.evidence_citation,
                status=RepairStatus.PROPOSED,
            )

    if finding.category == FindingCategory.TONE and finding.matched_text:
        replacement = "evidence-supported therapeutic option" if "cure" in finding.matched_text.lower() else "statistically evaluated outcome"
        return RepairSuggestion(
            workspace_id=workspace_id,
            submission_id=submission.id,
            run_id=run.id,
            finding_id=finding.id,
            segment_id=finding.segment_id,
            repair_type=RepairType.TONE_ADJUSTMENT,
            original_snippet=finding.matched_text,
            proposed_snippet=replacement,
            rationale=finding.description,
            evidence_citation=finding.evidence_citation,
            status=RepairStatus.PROPOSED,
        )

    return None


def list_submission_repairs(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> List[RepairSuggestion]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    return (
        db.query(RepairSuggestion)
        .filter(
            RepairSuggestion.workspace_id == workspace_id,
            RepairSuggestion.submission_id == submission_id,
        )
        .order_by(RepairSuggestion.created_at.desc())
        .all()
    )


def update_repair_status(
    db: Session,
    workspace_id: str,
    repair_id: str,
    new_status: RepairStatus,
    current_user: User,
    proposed_snippet: Optional[str] = None,
) -> RepairSuggestion:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    repair = (
        db.query(RepairSuggestion)
        .filter(RepairSuggestion.id == repair_id, RepairSuggestion.workspace_id == workspace_id)
        .first()
    )
    if not repair:
        raise ResourceNotFoundError("RepairSuggestion", repair_id)
    if repair.status == RepairStatus.APPLIED:
        raise BadRequestError("This repair has already been applied to a content version.")

    if proposed_snippet is not None:
        clean_snippet = proposed_snippet.strip()
        if not clean_snippet:
            raise BadRequestError("Proposed repair text cannot be blank.")
        repair.proposed_snippet = clean_snippet

    repair.status = new_status
    repair.reviewed_by_id = current_user.id
    db.commit()
    db.refresh(repair)
    return repair


def save_manual_revision(
    db: Session,
    workspace_id: str,
    submission_id: str,
    raw_text: str,
    change_summary: str,
    current_user: User,
    reverify: bool = True,
) -> dict:
    """Persist a user-edited content revision as a new immutable version without auto-approving."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    clean_text = raw_text.strip()
    if not clean_text:
        raise BadRequestError("Revised content text cannot be empty.")

    audit_service.ensure_initial_submission_version(db, submission, current_user)

    parsed = document_parser.parse_direct_text(clean_text)
    new_sha = generate_sha256_fingerprint(parsed.raw_text)

    db.query(ContentSegment).filter(ContentSegment.submission_id == submission.id).delete()
    submission.raw_text = parsed.raw_text
    submission.word_count = parsed.word_count
    submission.char_count = parsed.char_count
    submission.sha256_hash = new_sha
    submission.processed_at = datetime.now(timezone.utc)

    for seg in parsed.segments:
        db.add(
            ContentSegment(
                submission_id=submission.id,
                segment_index=seg.segment_index,
                page_number=seg.page_number,
                segment_type=seg.segment_type,
                segment_text=seg.segment_text,
                word_count=seg.word_count,
                char_count=seg.char_count,
            )
        )

    new_ver = audit_service.create_submission_version(
        db=db,
        submission=submission,
        change_summary=change_summary.strip(),
        source_event="manual_revision",
        actor=current_user,
        commit=False,
    )

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="manual_revision_saved",
        entity_type="ContentSubmission",
        entity_id=submission.id,
        summary=f"Saved manual revision v{new_ver.version_number} for '{submission.title}'.",
        details={"version_number": new_ver.version_number, "new_sha256_hash": new_sha},
        commit=False,
    )
    db.commit()

    verification_run = None
    if reverify:
        verification_run = claimguard_service.run_verification(
            db=db,
            workspace_id=workspace_id,
            submission_id=submission.id,
            current_user=current_user,
        )

    return {
        "submission_id": submission.id,
        "applied_count": 0,
        "new_version_number": new_ver.version_number,
        "new_sha256_hash": new_sha,
        "updated_raw_text": parsed.raw_text,
        "verification_run": verification_run,
    }


def apply_repairs(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
    repair_ids: Optional[List[str]] = None,
    reverify: bool = True,
) -> dict:
    """Apply accepted or explicitly selected Smart Brand Repairs to the submission text."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    submission = (
        db.query(ContentSubmission)
        .options(selectinload(ContentSubmission.segments))
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    audit_service.ensure_initial_submission_version(db, submission, current_user)

    q = db.query(RepairSuggestion).filter(
        RepairSuggestion.workspace_id == workspace_id,
        RepairSuggestion.submission_id == submission_id,
        RepairSuggestion.status != RepairStatus.APPLIED,
    )
    if repair_ids:
        q = q.filter(RepairSuggestion.id.in_(repair_ids))
    else:
        q = q.filter(RepairSuggestion.status == RepairStatus.ACCEPTED)

    repairs = q.order_by(RepairSuggestion.created_at.asc()).all()
    if not repairs:
        raise BadRequestError("No accepted or selected unapplied repair suggestions found.")

    updated_text = submission.raw_text or ""
    applied_list: List[RepairSuggestion] = []

    for rep in repairs:
        if rep.repair_type == RepairType.DISCLAIMER_APPEND or rep.original_snippet.startswith("[Append"):
            if rep.proposed_snippet.lower() not in updated_text.lower():
                updated_text = f"{updated_text.rstrip()}\n\n{rep.proposed_snippet}"
                applied_list.append(rep)
        elif rep.original_snippet:
            pattern = re.compile(re.escape(rep.original_snippet), re.IGNORECASE)
            if pattern.search(updated_text):
                updated_text = pattern.sub(rep.proposed_snippet, updated_text, count=1)
                applied_list.append(rep)

    if not applied_list:
        raise BadRequestError("Selected repairs did not match current submission content.")

    # Re-segment and recompute SHA-256 fingerprint
    parsed = document_parser.parse_direct_text(updated_text)
    new_sha = generate_sha256_fingerprint(parsed.raw_text)

    db.query(ContentSegment).filter(ContentSegment.submission_id == submission.id).delete()
    submission.raw_text = parsed.raw_text
    submission.word_count = parsed.word_count
    submission.char_count = parsed.char_count
    submission.sha256_hash = new_sha
    submission.processed_at = datetime.now(timezone.utc)

    for seg in parsed.segments:
        db.add(
            ContentSegment(
                submission_id=submission.id,
                segment_index=seg.segment_index,
                page_number=seg.page_number,
                segment_type=seg.segment_type,
                segment_text=seg.segment_text,
                word_count=seg.word_count,
                char_count=seg.char_count,
            )
        )

    new_ver = audit_service.create_submission_version(
        db=db,
        submission=submission,
        change_summary=f"Applied {len(applied_list)} Smart Brand Repair(s)",
        source_event="smart_repair",
        actor=current_user,
        commit=False,
    )

    for rep in applied_list:
        rep.status = RepairStatus.APPLIED
        rep.reviewed_by_id = current_user.id
        rep.applied_version_id = new_ver.id

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="repairs_applied",
        entity_type="ContentSubmission",
        entity_id=submission.id,
        summary=f"Applied {len(applied_list)} Smart Brand Repairs creating v{new_ver.version_number}.",
        details={
            "version_number": new_ver.version_number,
            "new_sha256_hash": new_sha,
            "repair_ids": [r.id for r in applied_list],
        },
        commit=False,
    )
    db.commit()

    verification_run = None
    if reverify:
        verification_run = claimguard_service.run_verification(
            db=db,
            workspace_id=workspace_id,
            submission_id=submission.id,
            current_user=current_user,
        )

    return {
        "submission_id": submission.id,
        "applied_count": len(applied_list),
        "new_version_number": new_ver.version_number,
        "new_sha256_hash": new_sha,
        "updated_raw_text": parsed.raw_text,
        "verification_run": verification_run,
    }
