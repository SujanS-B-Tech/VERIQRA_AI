import difflib
import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.core.errors import ResourceNotFoundError
from app.core.security import generate_sha256_fingerprint
from app.models.governance import AuditLog, SubmissionVersion
from app.models.submission import ContentSubmission
from app.models.user import User
from app.services import workspace_service

GENESIS_HASH = "0" * 64


def _compute_audit_entry_hash(
    previous_hash: str,
    workspace_id: Optional[str],
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    summary: str,
    details: Optional[Dict[str, Any]],
) -> str:
    payload = {
        "previous_hash": previous_hash,
        "workspace_id": workspace_id,
        "actor_id": actor_id,
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "summary": summary,
        "details": details or {},
    }
    canonical = json.dumps(payload, sort_keys=True, default=str)
    return generate_sha256_fingerprint(canonical)


def record_audit_event(
    db: Session,
    workspace_id: Optional[str],
    actor: Optional[User],
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    summary: str,
    details: Optional[Dict[str, Any]] = None,
    commit: bool = False,
) -> AuditLog:
    """Append an immutable, hash-chained governance event to the audit ledger."""
    latest = (
        db.query(AuditLog)
        .filter(AuditLog.workspace_id == workspace_id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .first()
    )
    previous_hash = latest.entry_hash if latest else GENESIS_HASH
    now = datetime.now(timezone.utc)
    if latest and latest.created_at:
        latest_ts = latest.created_at
        if latest_ts.tzinfo is None:
            latest_ts = latest_ts.replace(tzinfo=timezone.utc)
        if now <= latest_ts:
            now = latest_ts + timedelta(microseconds=1)

    actor_id = actor.id if actor else None
    actor_email = actor.email if actor else None

    entry_hash = _compute_audit_entry_hash(
        previous_hash=previous_hash,
        workspace_id=workspace_id,
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        summary=summary,
        details=details,
    )

    log = AuditLog(
        workspace_id=workspace_id,
        actor_id=actor_id,
        actor_email=actor_email,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        summary=summary,
        details=details,
        previous_hash=previous_hash,
        entry_hash=entry_hash,
        created_at=now,
        updated_at=now,
    )
    db.add(log)
    db.flush()
    if commit:
        db.commit()
        db.refresh(log)
    return log


def list_workspace_audit_logs(
    db: Session,
    workspace_id: str,
    current_user: User,
    action: Optional[str] = None,
    entity_type: Optional[str] = None,
    limit: int = 100,
) -> List[AuditLog]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    q = db.query(AuditLog).filter(AuditLog.workspace_id == workspace_id)
    if action:
        q = q.filter(AuditLog.action == action)
    if entity_type:
        q = q.filter(AuditLog.entity_type == entity_type)
    return q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()


def verify_audit_chain(db: Session, workspace_id: str, current_user: User) -> Dict[str, Any]:
    """Recompute every entry hash in chronological order to verify ledger integrity."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    entries = (
        db.query(AuditLog)
        .filter(AuditLog.workspace_id == workspace_id)
        .order_by(AuditLog.created_at.asc(), AuditLog.id.asc())
        .all()
    )

    expected_prev = GENESIS_HASH
    for entry in entries:
        if entry.previous_hash != expected_prev:
            return {
                "workspace_id": workspace_id,
                "total_entries": len(entries),
                "is_valid": False,
                "broken_entry_id": entry.id,
                "latest_hash": entries[-1].entry_hash if entries else None,
            }
        recomputed = _compute_audit_entry_hash(
            previous_hash=entry.previous_hash,
            workspace_id=entry.workspace_id,
            actor_id=entry.actor_id,
            action=entry.action,
            entity_type=entry.entity_type,
            entity_id=entry.entity_id,
            summary=entry.summary,
            details=entry.details,
        )
        if recomputed != entry.entry_hash:
            return {
                "workspace_id": workspace_id,
                "total_entries": len(entries),
                "is_valid": False,
                "broken_entry_id": entry.id,
                "latest_hash": entries[-1].entry_hash if entries else None,
            }
        expected_prev = entry.entry_hash

    return {
        "workspace_id": workspace_id,
        "total_entries": len(entries),
        "is_valid": True,
        "broken_entry_id": None,
        "latest_hash": entries[-1].entry_hash if entries else None,
    }


def ensure_initial_submission_version(
    db: Session,
    submission: ContentSubmission,
    actor: Optional[User],
) -> SubmissionVersion:
    """Create v1 snapshot if a submission has no recorded version history yet."""
    existing = (
        db.query(SubmissionVersion)
        .filter(SubmissionVersion.submission_id == submission.id)
        .order_by(SubmissionVersion.version_number.desc())
        .first()
    )
    if existing:
        return existing
    return create_submission_version(
        db=db,
        submission=submission,
        change_summary="Initial ingested content snapshot",
        source_event="initial_ingestion",
        actor=actor,
        commit=False,
    )


def create_submission_version(
    db: Session,
    submission: ContentSubmission,
    change_summary: str,
    source_event: str,
    actor: Optional[User],
    commit: bool = False,
) -> SubmissionVersion:
    """Persist an incremented immutable content version snapshot."""
    latest = (
        db.query(SubmissionVersion)
        .filter(SubmissionVersion.submission_id == submission.id)
        .order_by(SubmissionVersion.version_number.desc())
        .first()
    )
    next_num = (latest.version_number + 1) if latest else 1
    raw = submission.raw_text or ""
    sha = submission.sha256_hash or generate_sha256_fingerprint(raw)

    ver = SubmissionVersion(
        workspace_id=submission.workspace_id,
        submission_id=submission.id,
        version_number=next_num,
        raw_text=raw,
        sha256_hash=sha,
        word_count=submission.word_count,
        char_count=submission.char_count,
        change_summary=change_summary,
        source_event=source_event,
        created_by_id=actor.id if actor else submission.submitted_by_id,
    )
    db.add(ver)
    db.flush()
    if commit:
        db.commit()
        db.refresh(ver)
    return ver


def list_submission_versions(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> List[SubmissionVersion]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    sub = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not sub:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    versions = (
        db.query(SubmissionVersion)
        .options(joinedload(SubmissionVersion.created_by))
        .filter(SubmissionVersion.submission_id == submission_id)
        .order_by(SubmissionVersion.version_number.desc())
        .all()
    )
    if not versions and sub.raw_text is not None:
        v1 = ensure_initial_submission_version(db, sub, current_user)
        db.commit()
        db.refresh(v1)
        versions = [v1]
    return versions


def diff_submission_versions(
    db: Session,
    workspace_id: str,
    submission_id: str,
    from_version: int,
    to_version: int,
    current_user: User,
) -> Dict[str, Any]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    v_from = (
        db.query(SubmissionVersion)
        .filter(
            SubmissionVersion.workspace_id == workspace_id,
            SubmissionVersion.submission_id == submission_id,
            SubmissionVersion.version_number == from_version,
        )
        .first()
    )
    v_to = (
        db.query(SubmissionVersion)
        .filter(
            SubmissionVersion.workspace_id == workspace_id,
            SubmissionVersion.submission_id == submission_id,
            SubmissionVersion.version_number == to_version,
        )
        .first()
    )
    if not v_from:
        raise ResourceNotFoundError("SubmissionVersion", f"v{from_version}")
    if not v_to:
        raise ResourceNotFoundError("SubmissionVersion", f"v{to_version}")

    diff_lines = list(
        difflib.unified_diff(
            v_from.raw_text.splitlines(),
            v_to.raw_text.splitlines(),
            fromfile=f"v{from_version}",
            tofile=f"v{to_version}",
            lineterm="",
        )
    )
    return {
        "submission_id": submission_id,
        "from_version": from_version,
        "to_version": to_version,
        "unified_diff": diff_lines,
        "from_sha256": v_from.sha256_hash,
        "to_sha256": v_to.sha256_hash,
    }
