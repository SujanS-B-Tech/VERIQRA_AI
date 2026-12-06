import math
import os
from collections import defaultdict
from typing import Dict, List, Optional, Tuple
from PIL import Image

from app.core.errors import BadRequestError, ResourceNotFoundError
from app.models.governance import (
    ApprovalPassport,
    ReviewDecision,
    ReviewStatus,
    VerificationRun,
    VisualCheckStatus,
    VisualGovernanceCheck,
)
from app.models.submission import ContentSubmission, SubmissionType
from app.models.user import User
from app.models.workspace import AssetType
from app.schemas.governance import (
    CampaignSummaryItem,
    DominantColorItem,
    VisualGovernanceCheckResponse,
)
from app.services import audit_service, workspace_service


def _hex_to_rgb(hex_color: str) -> Optional[Tuple[int, int, int]]:
    h = str(hex_color).strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return None
    try:
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    except ValueError:
        return None


def _rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(
        max(0, min(255, int(rgb[0]))),
        max(0, min(255, int(rgb[1]))),
        max(0, min(255, int(rgb[2]))),
    )


def _relative_luminance(rgb: Tuple[int, int, int]) -> float:
    def channel(c: int) -> float:
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])


def _color_distance(c1: Tuple[int, int, int], c2: Tuple[int, int, int]) -> float:
    return math.sqrt((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2)


def _format_aspect_ratio(width: int, height: int) -> str:
    if width <= 0 or height <= 0:
        return "0:0"
    divisor = math.gcd(width, height)
    return f"{width // divisor}:{height // divisor}"


def _extract_brand_palette(db: Session, workspace_id: str) -> List[Tuple[str, str, Tuple[int, int, int]]]:
    assets = workspace_service.get_workspace_assets(db, workspace_id)
    palette: List[Tuple[str, str, Tuple[int, int, int]]] = []
    for asset in assets:
        if asset.asset_type == AssetType.COLOR_PALETTE and isinstance(asset.meta_data, dict):
            for name, val in asset.meta_data.items():
                rgb = _hex_to_rgb(str(val))
                if rgb:
                    palette.append((str(name), _rgb_to_hex(rgb), rgb))
    return palette


def run_visual_governance_check(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> VisualGovernanceCheck:
    """Analyze an image submission against workspace brand palettes, resolution, and WCAG contrast."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    submission = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)
    if submission.submission_type != SubmissionType.IMAGE:
        raise BadRequestError("Visual governance checks require an image submission.")
    if not submission.file_path or not os.path.exists(submission.file_path):
        raise ResourceNotFoundError("ImageFile", submission.original_filename or submission_id)

    palette = _extract_brand_palette(db, workspace_id)

    with Image.open(submission.file_path) as img:
        width, height = img.size
        rgb_img = img.convert("RGB")
        resized = rgb_img.resize((120, 120))
        quantized = resized.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
        raw_palette = quantized.getpalette() or []
        color_counts = sorted(quantized.getcolors() or [], reverse=True)
        total_pixels = sum(cnt for cnt, _ in color_counts) or 1

        # Compute luminance extremes on downsampled RGB for WCAG contrast estimate
        pixels = resized.get_flattened_data() if hasattr(resized, "get_flattened_data") else resized.getdata()
        lums = [_relative_luminance(px) for px in pixels]
        max_lum = max(lums) if lums else 1.0
        min_lum = min(lums) if lums else 0.0
        contrast_ratio = round((max_lum + 0.05) / (min_lum + 0.05), 2)

    dominant_items: List[Dict] = []
    matched_hexes: List[str] = []
    aligned_ratio = 0.0

    for count, idx in color_counts[:5]:
        base = idx * 3
        if base + 2 >= len(raw_palette):
            continue
        rgb = (raw_palette[base], raw_palette[base + 1], raw_palette[base + 2])
        hex_code = _rgb_to_hex(rgb)
        ratio = round(count / total_pixels, 3)

        closest_hex = None
        closest_name = None
        min_dist = None
        is_aligned = False

        if palette:
            best = min(palette, key=lambda p: _color_distance(rgb, p[2]))
            min_dist = round(_color_distance(rgb, best[2]), 1)
            closest_name = best[0]
            closest_hex = best[1]
            # Threshold <= 75 in RGB Euclidean space counts as brand palette aligned
            is_aligned = min_dist <= 75.0
            if is_aligned:
                aligned_ratio += ratio
                if closest_hex not in matched_hexes:
                    matched_hexes.append(closest_hex)

        dominant_items.append(
            DominantColorItem(
                hex=hex_code,
                ratio=ratio,
                closest_brand_hex=closest_hex,
                closest_brand_name=closest_name,
                distance=min_dist,
                is_aligned=is_aligned,
            ).model_dump()
        )

    color_score = round(min(100.0, aligned_ratio * 100.0), 1) if palette else 100.0
    resolution_passed = width >= 400 and height >= 300

    findings: List[str] = []
    recommendations: List[str] = []

    if not resolution_passed:
        findings.append(f"Image resolution ({width}x{height}px) is below recommended minimum (400x300px).")
        recommendations.append("Export creative at higher resolution (>= 800x600px) to prevent digital pixelation.")

    if palette and color_score < 40.0:
        findings.append(f"Low brand color alignment ({color_score}%): dominant hues diverge from registered workspace palette.")
        recommendations.append("Incorporate registered brand palette colors (e.g. primary/accent tones) for visual consistency.")

    if contrast_ratio < 3.0:
        findings.append(f"Low tonal contrast ratio ({contrast_ratio}:1); overlaid typography may fail WCAG AA legibility.")
        recommendations.append("Increase foreground/background tonal separation to maintain >= 4.5:1 contrast for body copy.")

    visual_score = color_score * 0.6 + (40.0 if resolution_passed else 15.0)
    if contrast_ratio < 3.0:
        visual_score = max(0.0, visual_score - 15.0)
    visual_score = round(min(100.0, visual_score), 1)

    if not findings:
        status = VisualCheckStatus.PASSED
    elif visual_score >= 60.0:
        status = VisualCheckStatus.WARNING
    else:
        status = VisualCheckStatus.FAILED

    check = VisualGovernanceCheck(
        workspace_id=workspace_id,
        submission_id=submission.id,
        checked_by_id=current_user.id,
        status=status,
        visual_score=visual_score,
        image_width=width,
        image_height=height,
        aspect_ratio=_format_aspect_ratio(width, height),
        dominant_colors=dominant_items,
        matched_palette_colors=matched_hexes,
        color_compliance_score=color_score,
        contrast_ratio=contrast_ratio,
        resolution_passed=resolution_passed,
        findings=findings,
        recommendations=recommendations,
    )
    db.add(check)
    db.flush()

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="visual_check_run",
        entity_type="VisualGovernanceCheck",
        entity_id=check.id,
        summary=f"Visual governance check on '{submission.title}' scored {visual_score}/100 ({status.value}).",
        details={"submission_id": submission.id, "visual_score": visual_score, "dimensions": f"{width}x{height}"},
        commit=False,
    )

    db.commit()
    db.refresh(check)
    return check


def serialize_visual_check(db: Session, check: VisualGovernanceCheck) -> VisualGovernanceCheckResponse:
    sub = db.query(ContentSubmission).filter(ContentSubmission.id == check.submission_id).first()
    return VisualGovernanceCheckResponse(
        id=check.id,
        workspace_id=check.workspace_id,
        submission_id=check.submission_id,
        submission_title=sub.title if sub else None,
        checked_by_id=check.checked_by_id,
        status=check.status,
        visual_score=check.visual_score,
        image_width=check.image_width,
        image_height=check.image_height,
        aspect_ratio=check.aspect_ratio,
        dominant_colors=[DominantColorItem(**c) for c in (check.dominant_colors or [])],
        matched_palette_colors=list(check.matched_palette_colors or []),
        color_compliance_score=check.color_compliance_score,
        contrast_ratio=check.contrast_ratio,
        resolution_passed=check.resolution_passed,
        findings=list(check.findings or []),
        recommendations=list(check.recommendations or []),
        created_at=check.created_at,
    )


def list_visual_checks(
    db: Session,
    workspace_id: str,
    current_user: User,
) -> List[VisualGovernanceCheck]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    return (
        db.query(VisualGovernanceCheck)
        .filter(VisualGovernanceCheck.workspace_id == workspace_id)
        .order_by(VisualGovernanceCheck.created_at.desc())
        .all()
    )


def get_campaign_governance_summary(
    db: Session,
    workspace_id: str,
    current_user: User,
) -> List[CampaignSummaryItem]:
    """Aggregate submissions by campaign to inspect cross-channel governance readiness."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    submissions = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.workspace_id == workspace_id)
        .all()
    )
    runs = db.query(VerificationRun).filter(VerificationRun.workspace_id == workspace_id).order_by(VerificationRun.created_at.asc()).all()
    reviews = db.query(ReviewDecision).filter(ReviewDecision.workspace_id == workspace_id).order_by(ReviewDecision.created_at.asc()).all()
    passports = db.query(ApprovalPassport).filter(ApprovalPassport.workspace_id == workspace_id, ApprovalPassport.is_revoked == False).all()
    vis_checks = db.query(VisualGovernanceCheck).filter(VisualGovernanceCheck.workspace_id == workspace_id).all()

    latest_run = {r.submission_id: r for r in runs}
    latest_rev = {r.submission_id: r for r in reviews}
    passport_subs = {p.submission_id for p in passports}
    vis_subs = {v.submission_id for v in vis_checks}

    groups: Dict[str, List[ContentSubmission]] = defaultdict(list)
    for s in submissions:
        key = (s.campaign_name or "Unassigned / Standalone").strip()
        groups[key].append(s)

    items: List[CampaignSummaryItem] = []
    for campaign_name, subs in sorted(groups.items()):
        channels = sorted({s.channel.value for s in subs})
        scores = [latest_run[s.id].compliance_score for s in subs if s.id in latest_run]
        avg_score = round(sum(scores) / len(scores), 1) if scores else None
        approved_count = sum(1 for s in subs if s.id in latest_rev and latest_rev[s.id].status == ReviewStatus.APPROVED)
        passport_count = sum(1 for s in subs if s.id in passport_subs)
        visual_count = sum(1 for s in subs if s.id in vis_subs)

        notes: List[str] = []
        unverified = sum(1 for s in subs if s.id not in latest_run)
        if unverified:
            notes.append(f"{unverified} submission(s) awaiting ClaimGuard verification.")
        if approved_count == len(subs) and len(subs) > 0:
            consistency_status = "approved"
            notes.append("All assets in campaign have human approval.")
        elif avg_score is not None and avg_score >= 80.0:
            consistency_status = "on_track"
        else:
            consistency_status = "attention_required"
            if avg_score is not None and avg_score < 80.0:
                notes.append("Average compliance score below 80 threshold.")

        items.append(
            CampaignSummaryItem(
                campaign_name=campaign_name,
                submission_count=len(subs),
                channels=channels,
                avg_compliance_score=avg_score,
                approved_count=approved_count,
                passport_count=passport_count,
                visual_checks_count=visual_count,
                consistency_status=consistency_status,
                notes=notes,
            )
        )

    return items
