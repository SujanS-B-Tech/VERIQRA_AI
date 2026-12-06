import json
import re
import time
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.errors import BadRequestError, ResourceNotFoundError
from app.core.security import generate_sha256_fingerprint
from app.models.governance import (
    ClaimClassification,
    FindingCategory,
    FindingSeverity,
    FindingStatus,
    VerificationFinding,
    VerificationRun,
    VerificationStatus,
)
from app.models.submission import ContentSegment, ContentSubmission, SegmentType
from app.models.user import User
from app.models.workspace import (
    ApprovedFact,
    BrandGuideline,
    Disclaimer,
    DisclaimerType,
    FactStatus,
    GuidelineRule,
    RuleCategory,
    RuleSeverity,
    RuleType,
    TermType,
    TerminologyRule,
)
from app.services import audit_service, workspace_service

# Channel normalization aliases connecting Submission channels with Disclaimer target_channels
CHANNEL_ALIASES: Dict[str, List[str]] = {
    "website": ["website", "landing_page", "web", "digital"],
    "social_media": ["social_media", "social", "twitter", "linkedin", "instagram"],
    "press_release": ["press_release", "pr", "news", "media"],
    "email_newsletter": ["email_newsletter", "email", "newsletter"],
    "print_collateral": ["print_collateral", "print_ad", "print", "digital_pdf", "leaflet"],
    "advertising": ["advertising", "paid_media", "ad", "print_ad"],
    "product_packaging": ["product_packaging", "packaging", "label"],
    "internal_document": ["internal_document", "internal"],
    "other": ["other"],
}

SEVERITY_PENALTY: Dict[FindingSeverity, float] = {
    FindingSeverity.CRITICAL: 20.0,
    FindingSeverity.HIGH: 12.0,
    FindingSeverity.MEDIUM: 6.0,
    FindingSeverity.LOW: 3.0,
    FindingSeverity.ADVISORY: 0.0,
}

HYPERBOLIC_CURATIVE_PATTERNS = [
    r"\b100%\s*(cure|effective|guaranteed|safe|proven)\b",
    r"\bmiracle\s+(cure|drug|treatment|solution)\b",
    r"\bguaranteed\s+(cure|results|outcomes|remission)\b",
    r"\bside[- ]effect\s*free\b",
    r"\bfoolproof\b",
    r"\bmagic\s+bullet\b",
]

CLAIM_TRIGGER_RE = re.compile(
    r"(\b\d+(?:\.\d+)?%|\bphase\s+(?:i|ii|iii|iv|1|2|3|4)\b|\bfda\b|\bclinically\s+proven\b|\bresponse\s+rate\b|\bsurvival\b|\bremission\b|\b100%\b)",
    re.IGNORECASE,
)
NUMBER_RE = re.compile(r"\b\d+(?:\.\d+)?%?")
WORD_TOKEN_RE = re.compile(r"\b[a-zA-Z0-9]{3,}\b")


def _map_rule_severity(sev: RuleSeverity) -> FindingSeverity:
    return FindingSeverity(sev.value)


def _tokenize(text: str) -> set:
    stopwords = {"the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "has", "have", "into", "over", "than"}
    return {w.lower() for w in WORD_TOKEN_RE.findall(text) if w.lower() not in stopwords}


def _compute_evidence_snapshot_hash(
    facts: List[ApprovedFact],
    terms: List[TerminologyRule],
    disclaimers: List[Disclaimer],
    guidelines: List[BrandGuideline],
) -> str:
    payload = {
        "facts": sorted([f"{f.id}:{f.status.value}:{f.version}:{f.statement}" for f in facts]),
        "terms": sorted([f"{t.id}:{t.term_type.value}:{t.term}:{t.preferred_alternative}" for t in terms]),
        "disclaimers": sorted([f"{d.id}:{d.version}:{d.statement}" for d in disclaimers]),
        "guidelines": sorted([f"{g.id}:{g.version}:{len(g.rules)}" for g in guidelines]),
    }
    return generate_sha256_fingerprint(json.dumps(payload, sort_keys=True))


def _check_terminology(
    segments: List[ContentSegment],
    raw_text: str,
    terms: List[TerminologyRule],
) -> List[Dict]:
    findings: List[Dict] = []
    active_terms = [t for t in terms if t.is_active]

    for rule in active_terms:
        sev = _map_rule_severity(rule.severity)
        if rule.term_type == TermType.PROHIBITED_WORD:
            pattern = re.compile(rf"\b{re.escape(rule.term)}\b", re.IGNORECASE)
            for seg in segments:
                match = pattern.search(seg.segment_text)
                if match:
                    alt = rule.preferred_alternative or "compliant brand phrasing"
                    findings.append({
                        "segment_id": seg.id,
                        "category": FindingCategory.TERMINOLOGY,
                        "severity": sev,
                        "status": FindingStatus.FAIL,
                        "claim_classification": ClaimClassification.REQUIRES_HUMAN_REVIEW,
                        "title": f"Prohibited Term Detected: '{rule.term}'",
                        "description": f"Prohibited terminology '{match.group(0)}' appears in segment #{seg.segment_index + 1}. {rule.context_notes or ''}".strip(),
                        "matched_text": match.group(0),
                        "evidence_source_type": "terminology_rule",
                        "evidence_source_id": rule.id,
                        "evidence_citation": f"Terminology Rule ({rule.term_type.value}): '{rule.term}' -> '{alt}'",
                        "confidence_score": 1.0,
                        "recommendation": f"Replace '{match.group(0)}' with approved alternative '{alt}'.",
                    })

        elif rule.term_type == TermType.PREFERRED_SPELLING:
            pattern = re.compile(rf"\b{re.escape(rule.term)}\b", re.IGNORECASE)
            for seg in segments:
                match = pattern.search(seg.segment_text)
                if match:
                    alt = rule.preferred_alternative or rule.term
                    findings.append({
                        "segment_id": seg.id,
                        "category": FindingCategory.TERMINOLOGY,
                        "severity": sev,
                        "status": FindingStatus.WARNING,
                        "claim_classification": ClaimClassification.REQUIRES_HUMAN_REVIEW,
                        "title": f"Non-Preferred Spelling: '{match.group(0)}'",
                        "description": f"Used '{match.group(0)}' instead of preferred term '{alt}'. {rule.context_notes or ''}".strip(),
                        "matched_text": match.group(0),
                        "evidence_source_type": "terminology_rule",
                        "evidence_source_id": rule.id,
                        "evidence_citation": f"Preferred Spelling Policy: use '{alt}' instead of '{rule.term}'",
                        "confidence_score": 1.0,
                        "recommendation": f"Update '{match.group(0)}' to '{alt}'.",
                    })

        elif rule.term_type == TermType.APPROVED_TERM:
            # Check if base brand word appears without required trademark symbol (e.g., AcuBio without ™)
            base_word = re.sub(r"[™®©]", "", rule.term).strip()
            if base_word and base_word != rule.term:
                bare_pattern = re.compile(rf"\b{re.escape(base_word)}\b(?![™®©])")
                for seg in segments:
                    match = bare_pattern.search(seg.segment_text)
                    if match:
                        findings.append({
                            "segment_id": seg.id,
                            "category": FindingCategory.TERMINOLOGY,
                            "severity": sev,
                            "status": FindingStatus.WARNING,
                            "claim_classification": ClaimClassification.REQUIRES_HUMAN_REVIEW,
                            "title": f"Missing Trademark Symbol on '{base_word}'",
                            "description": f"Approved trademark '{rule.term}' was referenced without its mark symbol. {rule.context_notes or ''}".strip(),
                            "matched_text": match.group(0),
                            "evidence_source_type": "terminology_rule",
                            "evidence_source_id": rule.id,
                            "evidence_citation": f"Trademark Policy: '{rule.term}'",
                            "confidence_score": 0.98,
                            "recommendation": f"Replace '{match.group(0)}' with '{rule.term}'.",
                        })
                        break

        elif rule.term_type == TermType.REQUIRED_PHRASE:
            if rule.term.lower() not in raw_text.lower():
                findings.append({
                    "segment_id": segments[-1].id if segments else None,
                    "category": FindingCategory.TERMINOLOGY,
                    "severity": sev,
                    "status": FindingStatus.WARNING,
                    "claim_classification": ClaimClassification.REQUIRES_HUMAN_REVIEW,
                    "title": f"Missing Required Phrase: '{rule.term}'",
                    "description": f"Required brand phrase '{rule.term}' was not detected in this submission. {rule.context_notes or ''}".strip(),
                    "matched_text": None,
                    "evidence_source_type": "terminology_rule",
                    "evidence_source_id": rule.id,
                    "evidence_citation": f"Required Phrase Rule: '{rule.preferred_alternative or rule.term}'",
                    "confidence_score": 0.95,
                    "recommendation": f"Include required phrase: '{rule.preferred_alternative or rule.term}'.",
                })

    return findings


def _check_disclaimers(
    submission: ContentSubmission,
    segments: List[ContentSegment],
    raw_text: str,
    disclaimers: List[Disclaimer],
) -> List[Dict]:
    findings: List[Dict] = []
    lower_raw = raw_text.lower()
    channel_keys = set(CHANNEL_ALIASES.get(submission.channel.value, [submission.channel.value]))
    active_disclaimers = [d for d in disclaimers if d.is_active]

    for disc in active_disclaimers:
        targets = {str(c).lower() for c in (disc.target_channels or [])}
        applies = (
            disc.disclaimer_type == DisclaimerType.MANDATORY
            or not targets
            or bool(targets & channel_keys)
        )
        if not applies:
            continue

        # Check exact statement or strong token overlap within disclaimer segments or full text
        disc_tokens = _tokenize(disc.statement)
        raw_tokens = _tokenize(raw_text)
        overlap_ratio = len(disc_tokens & raw_tokens) / max(len(disc_tokens), 1)
        has_disclaimer_segment = any(s.segment_type == SegmentType.DISCLAIMER for s in segments)
        exact_present = disc.statement.lower() in lower_raw

        if not exact_present and overlap_ratio < 0.55:
            sev = FindingSeverity.HIGH if disc.disclaimer_type == DisclaimerType.MANDATORY else FindingSeverity.MEDIUM
            findings.append({
                "segment_id": segments[-1].id if segments else None,
                "category": FindingCategory.DISCLAIMER,
                "severity": sev,
                "status": FindingStatus.FAIL if sev == FindingSeverity.HIGH else FindingStatus.WARNING,
                "claim_classification": ClaimClassification.REQUIRES_HUMAN_REVIEW,
                "title": f"Missing {disc.disclaimer_type.value.replace('_', ' ').title()} Disclaimer: {disc.title}",
                "description": (
                    f"Channel '{submission.channel.value}' requires '{disc.title}' (v{disc.version}), "
                    f"but matching legal wording was not detected"
                    f"{' despite disclaimer block present' if has_disclaimer_segment else ''}."
                ),
                "matched_text": None,
                "evidence_source_type": "disclaimer",
                "evidence_source_id": disc.id,
                "evidence_citation": f"Disclaimer '{disc.title}' v{disc.version}: {disc.statement}",
                "confidence_score": 0.92,
                "recommendation": f"Append required disclaimer: \"{disc.statement}\"",
            })

    return findings


def _check_factual_claims(
    segments: List[ContentSegment],
    all_facts: List[ApprovedFact],
) -> List[Dict]:
    findings: List[Dict] = []
    valid_facts = [f for f in all_facts if f.is_currently_valid()]
    expired_facts = [f for f in all_facts if f.status == FactStatus.EXPIRED or (f.status == FactStatus.VERIFIED and not f.is_currently_valid())]

    for seg in segments:
        if seg.segment_type in (SegmentType.DISCLAIMER, SegmentType.VISUAL_METADATA):
            continue
        if not CLAIM_TRIGGER_RE.search(seg.segment_text):
            continue

        seg_tokens = _tokenize(seg.segment_text)
        seg_numbers = set(NUMBER_RE.findall(seg.segment_text))

        # Check against expired facts first to warn against stale citations
        matched_expired = False
        for exp_fact in expired_facts:
            exp_tokens = _tokenize(exp_fact.statement + " " + exp_fact.title)
            if len(seg_tokens & exp_tokens) >= 3:
                matched_expired = True
                findings.append({
                    "segment_id": seg.id,
                    "category": FindingCategory.FACT_CLAIM,
                    "severity": FindingSeverity.HIGH,
                    "status": FindingStatus.FAIL,
                    "claim_classification": ClaimClassification.EXPIRED_EVIDENCE,
                    "title": f"Reference to Expired Fact: {exp_fact.title}",
                    "description": "Segment aligns with an expired/superseded fact in the Evidence Vault.",
                    "matched_text": seg.segment_text[:240],
                    "evidence_source_type": "approved_fact",
                    "evidence_source_id": exp_fact.id,
                    "evidence_citation": f"EXPIRED Fact ({exp_fact.source_name} / {exp_fact.source_url_or_ref})",
                    "confidence_score": 0.85,
                    "recommendation": "Remove or replace with a currently verified active fact from the workspace Evidence Vault.",
                })

        # Match against active verified facts
        best_fact: Optional[ApprovedFact] = None
        best_overlap = 0.0
        for fact in valid_facts:
            fact_tokens = _tokenize(fact.statement + " " + fact.title)
            if not fact_tokens:
                continue
            overlap = len(seg_tokens & fact_tokens) / max(len(fact_tokens), 1)
            if overlap > best_overlap:
                best_overlap = overlap
                best_fact = fact

        if best_fact and best_overlap >= 0.25:
            fact_numbers = set(NUMBER_RE.findall(best_fact.statement))
            pct_seg = {n for n in seg_numbers if "%" in n}
            pct_fact = {n for n in fact_numbers if "%" in n}

            if pct_seg and pct_fact and not (pct_seg <= pct_fact):
                findings.append({
                    "segment_id": seg.id,
                    "category": FindingCategory.FACT_CLAIM,
                    "severity": FindingSeverity.CRITICAL,
                    "status": FindingStatus.FAIL,
                    "claim_classification": ClaimClassification.CONTRADICTED,
                    "title": f"Numeric Claim Contradiction vs. '{best_fact.title}'",
                    "description": (
                        f"Submitted figure(s) {', '.join(sorted(pct_seg))} contradict verified source "
                        f"figure(s) {', '.join(sorted(pct_fact))}."
                    ),
                    "matched_text": seg.segment_text[:240],
                    "evidence_source_type": "approved_fact",
                    "evidence_source_id": best_fact.id,
                    "evidence_citation": f"{best_fact.source_name} ({best_fact.source_url_or_ref}): \"{best_fact.statement}\"",
                    "confidence_score": round(min(0.99, 0.65 + best_overlap), 2),
                    "recommendation": f"Align claim with verified evidence: \"{best_fact.statement}\"",
                })
            else:
                findings.append({
                    "segment_id": seg.id,
                    "category": FindingCategory.FACT_CLAIM,
                    "severity": FindingSeverity.ADVISORY,
                    "status": FindingStatus.PASS,
                    "claim_classification": ClaimClassification.VERIFIED,
                    "title": f"Verified Claim Supported by '{best_fact.title}'",
                    "description": (
                        f"Claim aligns with active verified evidence owned by {best_fact.responsible_owner}."
                    ),
                    "matched_text": seg.segment_text[:240],
                    "evidence_source_type": "approved_fact",
                    "evidence_source_id": best_fact.id,
                    "evidence_citation": f"{best_fact.source_name} ({best_fact.source_url_or_ref}): \"{best_fact.statement}\"",
                    "confidence_score": round(min(0.99, 0.70 + best_overlap), 2),
                    "recommendation": None,
                })
        elif not matched_expired:
            findings.append({
                "segment_id": seg.id,
                "category": FindingCategory.FACT_CLAIM,
                "severity": FindingSeverity.HIGH,
                "status": FindingStatus.WARNING,
                "claim_classification": ClaimClassification.UNSUPPORTED,
                "title": "Unsubstantiated Quantitative or Clinical Claim",
                "description": (
                    "Claim contains quantitative metrics or regulatory assertions without a matching "
                    "active verified record in the Approved Facts Vault."
                ),
                "matched_text": seg.segment_text[:240],
                "evidence_source_type": "approved_fact",
                "evidence_source_id": None,
                "evidence_citation": "No active verified ApprovedFact matched in workspace vault.",
                "confidence_score": 0.80,
                "recommendation": "Cite an approved fact from the Evidence Vault or register supporting peer-reviewed documentation before approval.",
            })

    return findings


def _check_guidelines_and_tone(
    segments: List[ContentSegment],
    guidelines: List[BrandGuideline],
) -> Tuple[List[Dict], int]:
    findings: List[Dict] = []
    active_rules: List[GuidelineRule] = []
    for g in guidelines:
        if g.is_active:
            active_rules.extend([r for r in g.rules if r.is_active])

    # Check hyperbolic / absolute curative phrasing against tone & messaging rules
    tone_rule = next(
        (r for r in active_rules if r.category in (RuleCategory.TONE, RuleCategory.MESSAGING) and r.rule_type in (RuleType.PROHIBITED, RuleType.MANDATORY)),
        None,
    )
    for seg in segments:
        if seg.segment_type == SegmentType.DISCLAIMER:
            continue
        for pat in HYPERBOLIC_CURATIVE_PATTERNS:
            m = re.search(pat, seg.segment_text, re.IGNORECASE)
            if m:
                sev = _map_rule_severity(tone_rule.severity) if tone_rule else FindingSeverity.CRITICAL
                findings.append({
                    "segment_id": seg.id,
                    "category": FindingCategory.TONE,
                    "severity": sev,
                    "status": FindingStatus.FAIL,
                    "title": f"Absolute or Hyperbolic Claim Detected: '{m.group(0)}'",
                    "description": "Language violates evidence-based non-hyperbolic communication standards.",
                    "matched_text": m.group(0),
                    "evidence_source_type": "guideline_rule",
                    "evidence_source_id": tone_rule.id if tone_rule else None,
                    "evidence_citation": (
                        f"Guideline Rule '{tone_rule.title}': {tone_rule.instruction}"
                        if tone_rule
                        else "Standard non-hyperbolic brand tone policy"
                    ),
                    "confidence_score": 0.96,
                    "recommendation": (
                        tone_rule.examples_positive
                        if tone_rule and tone_rule.examples_positive
                        else "Replace absolute or hyperbolic phrasing with measured, evidence-cited wording."
                    ),
                })

        # Readability / accessibility advisory for very dense paragraphs
        if seg.segment_type == SegmentType.PARAGRAPH and seg.word_count > 120:
            findings.append({
                "segment_id": seg.id,
                "category": FindingCategory.GUIDELINE,
                "severity": FindingSeverity.ADVISORY,
                "status": FindingStatus.WARNING,
                "title": "Dense Paragraph Readability Advisory",
                "description": f"Segment #{seg.segment_index + 1} contains {seg.word_count} words; splitting improves clarity and WCAG readability.",
                "matched_text": seg.segment_text[:160],
                "evidence_source_type": "guideline_rule",
                "evidence_source_id": None,
                "evidence_citation": "Accessibility & Editorial Clarity Guideline",
                "confidence_score": 0.85,
                "recommendation": "Break long paragraphs into concise 40-80 word blocks or bulleted points.",
            })

    return findings, len(active_rules)


def run_verification(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
    engine_mode: str = "deterministic",
) -> VerificationRun:
    """Execute ClaimGuard verification on a submission against workspace governance rules."""
    start = time.perf_counter()
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    submission = (
        db.query(ContentSubmission)
        .options(selectinload(ContentSubmission.segments))
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not submission:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    raw_text = (submission.raw_text or "").strip()
    if not raw_text:
        raise BadRequestError("Submission has no extracted text to verify.")

    audit_service.ensure_initial_submission_version(db, submission, current_user)

    facts = workspace_service.get_workspace_facts(db, workspace_id, only_verified=False)
    terms = workspace_service.get_workspace_terms(db, workspace_id)
    disclaimers = workspace_service.get_workspace_disclaimers(db, workspace_id)
    guidelines = workspace_service.get_workspace_guidelines(db, workspace_id)
    segments = list(submission.segments or [])

    findings_dicts: List[Dict] = []
    findings_dicts.extend(_check_terminology(segments, raw_text, terms))
    findings_dicts.extend(_check_disclaimers(submission, segments, raw_text, disclaimers))
    findings_dicts.extend(_check_factual_claims(segments, facts))
    guideline_findings, rules_checked = _check_guidelines_and_tone(segments, guidelines)
    findings_dicts.extend(guideline_findings)

    # Calculate score & severity breakdown (only non-PASS items count as issues)
    issue_findings = [f for f in findings_dicts if f["status"] != FindingStatus.PASS]
    verified_claims_count = sum(1 for f in findings_dicts if f.get("claim_classification") == ClaimClassification.VERIFIED)
    critical_count = sum(1 for f in issue_findings if f["severity"] == FindingSeverity.CRITICAL)
    high_count = sum(1 for f in issue_findings if f["severity"] == FindingSeverity.HIGH)
    medium_count = sum(1 for f in issue_findings if f["severity"] == FindingSeverity.MEDIUM)
    low_count = sum(1 for f in issue_findings if f["severity"] == FindingSeverity.LOW)

    total_penalty = sum(SEVERITY_PENALTY.get(f["severity"], 0.0) for f in issue_findings)
    compliance_score = round(max(0.0, 100.0 - total_penalty), 1)

    if critical_count > 0 or any(f["status"] == FindingStatus.FAIL for f in issue_findings):
        overall_status = VerificationStatus.FAILED if compliance_score < 60.0 or critical_count > 0 else VerificationStatus.FLAGGED
    elif len(issue_findings) > 0:
        overall_status = VerificationStatus.FLAGGED
    else:
        overall_status = VerificationStatus.PASSED

    snapshot_hash = _compute_evidence_snapshot_hash(facts, terms, disclaimers, guidelines)
    duration_ms = int((time.perf_counter() - start) * 1000)

    summary = (
        f"ClaimGuard audited {len(segments)} segments against {len(facts)} facts, "
        f"{len(terms)} terminology rules, {len(disclaimers)} disclaimers, and {rules_checked} guideline rules. "
        f"Score: {compliance_score}/100 ({len(issue_findings)} issues, {verified_claims_count} verified claims)."
    )

    run = VerificationRun(
        workspace_id=workspace_id,
        submission_id=submission.id,
        triggered_by_id=current_user.id,
        engine_mode=engine_mode,
        rule_engine_version=settings.RULE_ENGINE_VERSION,
        ai_provider=settings.AI_PROVIDER,
        overall_status=overall_status,
        compliance_score=compliance_score,
        total_findings=len(issue_findings),
        verified_claims_count=verified_claims_count,
        critical_count=critical_count,
        high_count=high_count,
        medium_count=medium_count,
        low_count=low_count,
        facts_checked=len(facts),
        terms_checked=len(terms),
        disclaimers_checked=len(disclaimers),
        rules_checked=rules_checked,
        evidence_snapshot_hash=snapshot_hash,
        summary=summary,
        duration_ms=duration_ms,
    )
    db.add(run)
    db.flush()

    for f_data in findings_dicts:
        db.add(
            VerificationFinding(
                run_id=run.id,
                submission_id=submission.id,
                **f_data,
            )
        )

    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="verification_run",
        entity_type="ContentSubmission",
        entity_id=submission.id,
        summary=summary,
        details={
            "run_id": run.id,
            "compliance_score": compliance_score,
            "overall_status": overall_status.value,
            "total_findings": len(findings_dicts),
        },
        commit=False,
    )

    db.commit()
    return get_verification_run(db, workspace_id, run.id, current_user)


def list_submission_verifications(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> List[VerificationRun]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    return (
        db.query(VerificationRun)
        .options(selectinload(VerificationRun.findings))
        .filter(VerificationRun.workspace_id == workspace_id, VerificationRun.submission_id == submission_id)
        .order_by(VerificationRun.created_at.desc())
        .all()
    )


def get_verification_run(
    db: Session,
    workspace_id: str,
    run_id: str,
    current_user: User,
) -> VerificationRun:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    run = (
        db.query(VerificationRun)
        .options(selectinload(VerificationRun.findings))
        .filter(VerificationRun.id == run_id, VerificationRun.workspace_id == workspace_id)
        .first()
    )
    if not run:
        raise ResourceNotFoundError("VerificationRun", run_id)
    return run
