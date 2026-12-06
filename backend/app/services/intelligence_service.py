from collections import Counter, defaultdict
from typing import Dict, List
from sqlalchemy.orm import Session

from app.models.governance import (
    ApprovalPassport,
    RepairStatus,
    RepairSuggestion,
    ReviewDecision,
    ReviewStatus,
    VerificationFinding,
    VerificationRun,
    VerificationStatus,
)
from app.models.submission import ContentSubmission
from app.models.user import User
from app.models.workspace import FactStatus
from app.schemas.governance import (
    ChannelMetricItem,
    IntelligenceDashboardResponse,
    KeyCountItem,
)
from app.services import workspace_service


def get_workspace_intelligence(
    db: Session,
    workspace_id: str,
    current_user: User,
) -> IntelligenceDashboardResponse:
    """Compute live compliance and governance intelligence directly from workspace records."""
    ws = workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    submissions = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.workspace_id == workspace_id)
        .order_by(ContentSubmission.created_at.asc())
        .all()
    )
    runs = (
        db.query(VerificationRun)
        .filter(VerificationRun.workspace_id == workspace_id)
        .order_by(VerificationRun.created_at.asc())
        .all()
    )
    reviews = (
        db.query(ReviewDecision)
        .filter(ReviewDecision.workspace_id == workspace_id)
        .order_by(ReviewDecision.created_at.asc())
        .all()
    )
    passports = (
        db.query(ApprovalPassport)
        .filter(ApprovalPassport.workspace_id == workspace_id, ApprovalPassport.is_revoked == False)
        .all()
    )
    repairs_applied = (
        db.query(RepairSuggestion)
        .filter(RepairSuggestion.workspace_id == workspace_id, RepairSuggestion.status == RepairStatus.APPLIED)
        .count()
    )
    facts = workspace_service.get_workspace_facts(db, workspace_id, only_verified=False)

    # Latest verification run per submission
    latest_run_by_sub: Dict[str, VerificationRun] = {}
    for r in runs:
        latest_run_by_sub[r.submission_id] = r

    # Latest review per submission
    latest_review_by_sub: Dict[str, ReviewDecision] = {}
    for rv in reviews:
        latest_review_by_sub[rv.submission_id] = rv

    latest_runs = list(latest_run_by_sub.values())
    avg_score = (
        round(sum(r.compliance_score for r in latest_runs) / len(latest_runs), 1)
        if latest_runs
        else None
    )
    passed_count = sum(1 for r in latest_runs if r.overall_status == VerificationStatus.PASSED)
    pass_rate = round((passed_count / len(latest_runs)) * 100.0, 1) if latest_runs else 0.0

    approved_submissions = sum(1 for rv in latest_review_by_sub.values() if rv.status == ReviewStatus.APPROVED)
    pending_review_count = sum(1 for rv in latest_review_by_sub.values() if rv.status == ReviewStatus.PENDING_REVIEW)

    # Fact vault health
    fact_health = {
        "valid": sum(1 for f in facts if f.is_currently_valid()),
        "expired": sum(1 for f in facts if f.status == FactStatus.EXPIRED or (f.status == FactStatus.VERIFIED and not f.is_currently_valid())),
        "pending": sum(1 for f in facts if f.status == FactStatus.PENDING_VERIFICATION),
        "archived": sum(1 for f in facts if f.status == FactStatus.ARCHIVED),
    }

    # Findings breakdown across latest runs
    latest_run_ids = [r.id for r in latest_runs]
    cat_counter: Counter = Counter()
    sev_counter: Counter = Counter()
    title_counter: Counter = Counter()
    if latest_run_ids:
        findings = (
            db.query(VerificationFinding)
            .filter(VerificationFinding.run_id.in_(latest_run_ids))
            .all()
        )
        for f in findings:
            cat_counter[f.category.value] += 1
            sev_counter[f.severity.value] += 1
            title_counter[f.title] += 1

    # Channel metrics
    by_channel: Dict[str, List[ContentSubmission]] = defaultdict(list)
    for sub in submissions:
        by_channel[sub.channel.value].append(sub)

    channel_metrics: List[ChannelMetricItem] = []
    for ch, ch_subs in sorted(by_channel.items()):
        ch_scores = [latest_run_by_sub[s.id].compliance_score for s in ch_subs if s.id in latest_run_by_sub]
        ch_approved = sum(
            1 for s in ch_subs if s.id in latest_review_by_sub and latest_review_by_sub[s.id].status == ReviewStatus.APPROVED
        )
        channel_metrics.append(
            ChannelMetricItem(
                channel=ch,
                submissions=len(ch_subs),
                avg_score=round(sum(ch_scores) / len(ch_scores), 1) if ch_scores else None,
                approved_count=ch_approved,
            )
        )

    sub_title_map = {s.id: s.title for s in submissions}
    recent_trend = [
        {
            "run_id": r.id,
            "submission_title": sub_title_map.get(r.submission_id, r.submission_id),
            "compliance_score": r.compliance_score,
            "total_findings": r.total_findings,
            "timestamp": r.created_at.isoformat(),
        }
        for r in runs[-12:]
    ]

    return IntelligenceDashboardResponse(
        workspace_id=ws.id,
        workspace_name=ws.name,
        total_submissions=len(submissions),
        verified_submissions=len(latest_runs),
        avg_compliance_score=avg_score,
        pass_rate_percent=pass_rate,
        approved_submissions=approved_submissions,
        pending_review_count=pending_review_count,
        issued_passports_count=len(passports),
        total_repairs_applied=repairs_applied,
        fact_vault_health=fact_health,
        findings_by_category=[KeyCountItem(key=k, count=v) for k, v in cat_counter.most_common()],
        findings_by_severity=[KeyCountItem(key=k, count=v) for k, v in sev_counter.most_common()],
        channel_metrics=channel_metrics,
        recent_score_trend=recent_trend,
        top_flagged_titles=[KeyCountItem(key=k, count=v) for k, v in title_counter.most_common(6)],
    )
