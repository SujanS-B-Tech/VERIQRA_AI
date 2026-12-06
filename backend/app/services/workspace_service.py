import os
import re
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.orm import Session, joinedload, selectinload
from app.core.config import settings
from app.core.errors import BadRequestError, ForbiddenError, ResourceNotFoundError
from app.core.files import safe_delete_file
from app.models.user import User, UserRole
from app.models.workspace import (
    Workspace,
    WorkspaceMember,
    BrandGuideline,
    GuidelineRule,
    ApprovedFact,
    TerminologyRule,
    Disclaimer,
    BrandAsset,
    WorkspaceRole,
    FactStatus,
    RuleCategory,
    RuleType,
    RuleSeverity,
    TermType,
    DisclaimerType,
    AssetType,
)
from app.schemas.workspace import (
    WorkspaceCreateRequest,
    WorkspaceUpdateRequest,
    BrandGuidelineCreateRequest,
    GuidelineRuleCreateRequest,
    ApprovedFactCreateRequest,
    ApprovedFactUpdateRequest,
    TerminologyRuleCreateRequest,
    TerminologyRuleUpdateRequest,
    DisclaimerCreateRequest,
    DisclaimerUpdateRequest,
    BrandAssetCreateRequest,
)


def generate_slug(name: str) -> str:
    """Generates a URL-friendly lowercase slug from a brand name."""
    clean = re.sub(r'[^a-zA-Z0-9\s-]', '', name).strip().lower()
    return re.sub(r'[\s-]+', '-', clean)


# --- Workspace Management ---

def get_workspace_by_id(db: Session, workspace_id: str) -> Optional[Workspace]:
    return db.query(Workspace).filter(Workspace.id == workspace_id).first()


def get_workspace_by_slug(db: Session, slug: str) -> Optional[Workspace]:
    return db.query(Workspace).filter(Workspace.slug == slug).first()


def get_accessible_workspaces(db: Session, user: User) -> List[Workspace]:
    """
    Returns all workspaces for global administrators;
    returns workspaces where user is an active member for other roles.
    """
    loader_options = (
        selectinload(Workspace.members),
        selectinload(Workspace.guidelines),
        selectinload(Workspace.facts),
        selectinload(Workspace.terms),
        selectinload(Workspace.disclaimers),
        selectinload(Workspace.assets),
    )
    if user.role == UserRole.ADMIN:
        return (
            db.query(Workspace)
            .options(*loader_options)
            .order_by(Workspace.created_at.desc())
            .all()
        )

    # Filter by user membership
    return (
        db.query(Workspace)
        .options(*loader_options)
        .join(WorkspaceMember, WorkspaceMember.workspace_id == Workspace.id)
        .filter(WorkspaceMember.user_id == user.id, Workspace.is_active == True)
        .order_by(Workspace.created_at.desc())
        .all()
    )


def check_user_workspace_access(
    db: Session,
    workspace_id: str,
    user: User,
    require_manager: bool = False,
) -> Workspace:
    """
    Enforces workspace-level isolation and role authorization.
    Admins bypass workspace boundary.
    If require_manager is True, requires ADMIN or workspace BRAND_MANAGER membership.
    """
    ws = get_workspace_by_id(db, workspace_id)
    if not ws:
        raise ResourceNotFoundError("Workspace", workspace_id)

    if user.role == UserRole.ADMIN:
        return ws

    membership = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user.id)
        .first()
    )
    if not membership:
        raise ForbiddenError(f"Access denied: You are not assigned to brand workspace '{ws.name}'.")

    if require_manager and membership.role != WorkspaceRole.BRAND_MANAGER:
        raise ForbiddenError("This operation requires Brand Manager authority within this workspace.")

    return ws


def create_workspace(db: Session, data: WorkspaceCreateRequest, creator: User) -> Workspace:
    """
    Creates a new workspace, generates a unique slug, and assigns the creator.
    """
    base_slug = generate_slug(data.name)
    slug = base_slug
    counter = 1
    while get_workspace_by_slug(db, slug):
        slug = f"{base_slug}-{counter}"
        counter += 1

    ws = Workspace(
        name=data.name.strip(),
        slug=slug,
        description=data.description.strip() if data.description else None,
        industry=data.industry.strip(),
        website=data.website.strip() if data.website else None,
        is_active=True,
        created_by_id=creator.id,
    )
    db.add(ws)
    db.commit()
    db.refresh(ws)

    # Assign creator as Brand Manager of this workspace
    assign_workspace_member(db, ws.id, creator.id, WorkspaceRole.BRAND_MANAGER)

    return ws


def update_workspace(db: Session, workspace_id: str, data: WorkspaceUpdateRequest) -> Workspace:
    ws = get_workspace_by_id(db, workspace_id)
    if not ws:
        raise ResourceNotFoundError("Workspace", workspace_id)

    if data.name is not None:
        ws.name = data.name.strip()
    if data.description is not None:
        ws.description = data.description.strip()
    if data.industry is not None:
        ws.industry = data.industry.strip()
    if data.website is not None:
        ws.website = data.website.strip()
    if data.is_active is not None:
        ws.is_active = data.is_active

    db.commit()
    db.refresh(ws)
    return ws


def assign_workspace_member(
    db: Session,
    workspace_id: str,
    user_id: str,
    role: WorkspaceRole,
) -> WorkspaceMember:
    """Assigns or updates a user's role in a workspace."""
    member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user_id)
        .first()
    )
    if member:
        member.role = role
    else:
        member = WorkspaceMember(
            workspace_id=workspace_id,
            user_id=user_id,
            role=role,
        )
        db.add(member)

    db.commit()
    db.refresh(member)
    return member


def remove_workspace_member(db: Session, workspace_id: str, user_id: str) -> None:
    member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == user_id)
        .first()
    )
    if member:
        db.delete(member)
        db.commit()


def get_workspace_members(db: Session, workspace_id: str) -> List[WorkspaceMember]:
    return (
        db.query(WorkspaceMember)
        .options(joinedload(WorkspaceMember.user))
        .filter(WorkspaceMember.workspace_id == workspace_id)
        .all()
    )


# --- Guideline Management ---

def get_workspace_guidelines(db: Session, workspace_id: str) -> List[BrandGuideline]:
    return (
        db.query(BrandGuideline)
        .options(selectinload(BrandGuideline.rules))
        .filter(BrandGuideline.workspace_id == workspace_id)
        .order_by(BrandGuideline.created_at.desc())
        .all()
    )


def create_guideline(
    db: Session,
    workspace_id: str,
    data: BrandGuidelineCreateRequest,
    creator: User,
) -> BrandGuideline:
    guideline = BrandGuideline(
        workspace_id=workspace_id,
        name=data.name.strip(),
        version=data.version.strip(),
        is_active=True,
        effective_from=data.effective_from or datetime.now(timezone.utc),
        effective_to=data.effective_to,
        created_by_id=creator.id,
    )
    db.add(guideline)
    db.commit()
    db.refresh(guideline)

    if data.rules:
        for r_in in data.rules:
            add_guideline_rule(db, workspace_id, guideline.id, r_in)
        db.refresh(guideline)

    return guideline


def add_guideline_rule(
    db: Session,
    workspace_id: str,
    guideline_id: str,
    data: GuidelineRuleCreateRequest,
) -> GuidelineRule:
    guideline = (
        db.query(BrandGuideline)
        .filter(BrandGuideline.id == guideline_id, BrandGuideline.workspace_id == workspace_id)
        .first()
    )
    if not guideline:
        raise ResourceNotFoundError("BrandGuideline", guideline_id)

    rule = GuidelineRule(
        guideline_id=guideline.id,
        category=data.category,
        rule_type=data.rule_type,
        severity=data.severity,
        title=data.title.strip(),
        instruction=data.instruction.strip(),
        examples_positive=data.examples_positive.strip() if data.examples_positive else None,
        examples_negative=data.examples_negative.strip() if data.examples_negative else None,
        is_active=True,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


# --- Approved Facts Management (Powers Module 5 ClaimGuard) ---

def get_workspace_facts(
    db: Session,
    workspace_id: str,
    only_verified: bool = False,
) -> List[ApprovedFact]:
    """
    Retrieves facts for a workspace.
    If only_verified is True, strictly returns verified and non-expired facts.
    """
    query = db.query(ApprovedFact).filter(ApprovedFact.workspace_id == workspace_id)
    if only_verified:
        now = datetime.now(timezone.utc)
        query = query.filter(
            ApprovedFact.status == FactStatus.VERIFIED,
            (ApprovedFact.expiration_date == None) | (ApprovedFact.expiration_date >= now),
        )
    return query.order_by(ApprovedFact.created_at.desc()).all()


def create_approved_fact(
    db: Session,
    workspace_id: str,
    data: ApprovedFactCreateRequest,
    creator: User,
) -> ApprovedFact:
    fact = ApprovedFact(
        workspace_id=workspace_id,
        title=data.title.strip(),
        statement=data.statement.strip(),
        description=data.description.strip() if data.description else None,
        source_name=data.source_name.strip(),
        source_url_or_ref=data.source_url_or_ref.strip(),
        status=data.status,
        last_verified_date=datetime.now(timezone.utc) if data.status == FactStatus.VERIFIED else None,
        expiration_date=data.expiration_date,
        responsible_owner=data.responsible_owner.strip(),
        version=data.version.strip(),
        created_by_id=creator.id,
    )
    db.add(fact)
    db.commit()
    db.refresh(fact)
    return fact


def update_approved_fact(
    db: Session,
    workspace_id: str,
    fact_id: str,
    data: ApprovedFactUpdateRequest,
) -> ApprovedFact:
    fact = (
        db.query(ApprovedFact)
        .filter(ApprovedFact.id == fact_id, ApprovedFact.workspace_id == workspace_id)
        .first()
    )
    if not fact:
        raise ResourceNotFoundError("ApprovedFact", fact_id)

    if data.title is not None:
        fact.title = data.title.strip()
    if data.statement is not None:
        fact.statement = data.statement.strip()
    if data.description is not None:
        fact.description = data.description.strip()
    if data.source_name is not None:
        fact.source_name = data.source_name.strip()
    if data.source_url_or_ref is not None:
        fact.source_url_or_ref = data.source_url_or_ref.strip()
    if data.status is not None:
        fact.status = data.status
        if data.status == FactStatus.VERIFIED:
            fact.last_verified_date = datetime.now(timezone.utc)
    if data.expiration_date is not None:
        fact.expiration_date = data.expiration_date
    if data.responsible_owner is not None:
        fact.responsible_owner = data.responsible_owner.strip()
    if data.version is not None:
        fact.version = data.version.strip()

    db.commit()
    db.refresh(fact)
    return fact


def delete_approved_fact(db: Session, workspace_id: str, fact_id: str) -> None:
    fact = (
        db.query(ApprovedFact)
        .filter(ApprovedFact.id == fact_id, ApprovedFact.workspace_id == workspace_id)
        .first()
    )
    if not fact:
        raise ResourceNotFoundError("ApprovedFact", fact_id)
    db.delete(fact)
    db.commit()


# --- Terminology Management ---

def get_workspace_terms(db: Session, workspace_id: str) -> List[TerminologyRule]:
    return (
        db.query(TerminologyRule)
        .filter(TerminologyRule.workspace_id == workspace_id)
        .order_by(TerminologyRule.created_at.desc())
        .all()
    )


def create_terminology_rule(
    db: Session,
    workspace_id: str,
    data: TerminologyRuleCreateRequest,
) -> TerminologyRule:
    term = TerminologyRule(
        workspace_id=workspace_id,
        term=data.term.strip(),
        term_type=data.term_type,
        preferred_alternative=data.preferred_alternative.strip() if data.preferred_alternative else None,
        context_notes=data.context_notes.strip() if data.context_notes else None,
        severity=data.severity,
        is_active=True,
    )
    db.add(term)
    db.commit()
    db.refresh(term)
    return term


def update_terminology_rule(
    db: Session,
    workspace_id: str,
    term_id: str,
    data: TerminologyRuleUpdateRequest,
) -> TerminologyRule:
    rule = (
        db.query(TerminologyRule)
        .filter(TerminologyRule.id == term_id, TerminologyRule.workspace_id == workspace_id)
        .first()
    )
    if not rule:
        raise ResourceNotFoundError("TerminologyRule", term_id)

    if data.term is not None:
        rule.term = data.term.strip()
    if data.term_type is not None:
        rule.term_type = data.term_type
    if data.preferred_alternative is not None:
        rule.preferred_alternative = data.preferred_alternative.strip()
    if data.context_notes is not None:
        rule.context_notes = data.context_notes.strip()
    if data.severity is not None:
        rule.severity = data.severity
    if data.is_active is not None:
        rule.is_active = data.is_active

    db.commit()
    db.refresh(rule)
    return rule


def delete_terminology_rule(db: Session, workspace_id: str, term_id: str) -> None:
    rule = (
        db.query(TerminologyRule)
        .filter(TerminologyRule.id == term_id, TerminologyRule.workspace_id == workspace_id)
        .first()
    )
    if not rule:
        raise ResourceNotFoundError("TerminologyRule", term_id)
    db.delete(rule)
    db.commit()


# --- Disclaimer Management ---

def get_workspace_disclaimers(db: Session, workspace_id: str) -> List[Disclaimer]:
    return (
        db.query(Disclaimer)
        .filter(Disclaimer.workspace_id == workspace_id)
        .order_by(Disclaimer.created_at.desc())
        .all()
    )


def create_disclaimer(
    db: Session,
    workspace_id: str,
    data: DisclaimerCreateRequest,
) -> Disclaimer:
    disc = Disclaimer(
        workspace_id=workspace_id,
        title=data.title.strip(),
        disclaimer_type=data.disclaimer_type,
        statement=data.statement.strip(),
        target_channels=data.target_channels,
        version=data.version.strip(),
        is_active=True,
    )
    db.add(disc)
    db.commit()
    db.refresh(disc)
    return disc


def update_disclaimer(
    db: Session,
    workspace_id: str,
    disclaimer_id: str,
    data: DisclaimerUpdateRequest,
) -> Disclaimer:
    disc = (
        db.query(Disclaimer)
        .filter(Disclaimer.id == disclaimer_id, Disclaimer.workspace_id == workspace_id)
        .first()
    )
    if not disc:
        raise ResourceNotFoundError("Disclaimer", disclaimer_id)

    if data.title is not None:
        disc.title = data.title.strip()
    if data.disclaimer_type is not None:
        disc.disclaimer_type = data.disclaimer_type
    if data.statement is not None:
        disc.statement = data.statement.strip()
    if data.target_channels is not None:
        disc.target_channels = data.target_channels
    if data.version is not None:
        disc.version = data.version.strip()
    if data.is_active is not None:
        disc.is_active = data.is_active

    db.commit()
    db.refresh(disc)
    return disc


def delete_disclaimer(db: Session, workspace_id: str, disclaimer_id: str) -> None:
    disc = (
        db.query(Disclaimer)
        .filter(Disclaimer.id == disclaimer_id, Disclaimer.workspace_id == workspace_id)
        .first()
    )
    if not disc:
        raise ResourceNotFoundError("Disclaimer", disclaimer_id)
    db.delete(disc)
    db.commit()


# --- Brand Assets Management ---

def get_workspace_assets(db: Session, workspace_id: str) -> List[BrandAsset]:
    return (
        db.query(BrandAsset)
        .filter(BrandAsset.workspace_id == workspace_id)
        .order_by(BrandAsset.created_at.desc())
        .all()
    )


def get_brand_asset_by_id(db: Session, workspace_id: str, asset_id: str) -> BrandAsset:
    asset = (
        db.query(BrandAsset)
        .filter(BrandAsset.id == asset_id, BrandAsset.workspace_id == workspace_id)
        .first()
    )
    if not asset:
        raise ResourceNotFoundError("BrandAsset", asset_id)
    return asset


def create_brand_asset(
    db: Session,
    workspace_id: str,
    data: BrandAssetCreateRequest,
    uploader: User,
) -> BrandAsset:
    asset = BrandAsset(
        workspace_id=workspace_id,
        name=data.name.strip(),
        asset_type=data.asset_type,
        file_url=data.file_url.strip(),
        file_name=data.file_name.strip(),
        file_size_bytes=data.file_size_bytes,
        mime_type=data.mime_type.strip(),
        meta_data=data.meta_data,
        uploaded_by_id=uploader.id,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


def delete_brand_asset(db: Session, workspace_id: str, asset_id: str) -> None:
    asset = get_brand_asset_by_id(db, workspace_id, asset_id)
    stored_path = (asset.meta_data or {}).get("stored_path") if isinstance(asset.meta_data, dict) else None
    if stored_path:
        safe_delete_file(stored_path, settings.WORKSPACE_UPLOAD_DIR)
    db.delete(asset)
    db.commit()


# --- Default Seed Data ---

def seed_default_workspaces(db: Session, admin_user: User) -> None:
    """
    Seeds comprehensive initial workspaces with brand guidelines, approved facts,
    terminology rules, disclaimers, and asset references for immediate demonstration.
    """
    from app.services.user_service import get_user_by_email

    manager_user = get_user_by_email(db, "manager@veriqra.ai")
    creator_user = get_user_by_email(db, "creator@veriqra.ai")
    reviewer_user = get_user_by_email(db, "reviewer@veriqra.ai")

    ws = get_workspace_by_slug(db, "acuhealth-biopharma")
    if not ws:
        ws = Workspace(
            name="AcuHealth Biopharma",
            slug="acuhealth-biopharma",
            description="Clinical-stage oncology therapeutics and targeted biological immunology.",
            industry="Healthcare & Biotech",
            website="https://acuhealth.example.com",
            is_active=True,
            created_by_id=admin_user.id,
        )
        db.add(ws)
        db.commit()
        db.refresh(ws)

        # Assign default team members
        assign_workspace_member(db, ws.id, admin_user.id, WorkspaceRole.BRAND_MANAGER)

        # 1. Guideline: Core Identity & Voice
        guideline = BrandGuideline(
            workspace_id=ws.id,
            name="Clinical Brand Identity & Regulatory Tone Guidelines",
            version="2.1",
            is_active=True,
            created_by_id=admin_user.id,
        )
        db.add(guideline)
        db.commit()
        db.refresh(guideline)

        # Rules
        rules_data = [
            GuidelineRule(
                guideline_id=guideline.id,
                category=RuleCategory.TONE,
                rule_type=RuleType.MANDATORY,
                severity=RuleSeverity.CRITICAL,
                title="Evidence-Based Clinical Tone",
                instruction="All promotional statements must cite peer-reviewed Phase III studies or FDA filings. Do not use hyperbolic superlatives.",
                examples_positive="Approved: 'Phase III data demonstrated an 87.4% reduction in tumor markers.'",
                examples_negative="Violates: 'The most miraculous cancer miracle drug ever invented.'",
            ),
            GuidelineRule(
                guideline_id=guideline.id,
                category=RuleCategory.MESSAGING,
                rule_type=RuleType.PROHIBITED,
                severity=RuleSeverity.CRITICAL,
                title="No Absolute Curative Claims",
                instruction="Never state or imply that any therapy offers a 100% cure rate or foolproof outcomes.",
                examples_positive="Approved: 'Demonstrated statistically significant therapeutic remission.'",
                examples_negative="Violates: 'Guaranteed 100% cure for advanced lymphoma.'",
            ),
            GuidelineRule(
                guideline_id=guideline.id,
                category=RuleCategory.VISUAL_IDENTITY,
                rule_type=RuleType.RECOMMENDED,
                severity=RuleSeverity.HIGH,
                title="Primary Color Palette Compliance",
                instruction="Use Forest Green (#183B2B) for primary brand marks and Warm Ivory (#FDFBF7) for high-contrast legible backgrounds.",
                examples_positive="Approved: Primary header in Forest Green (#183B2B)",
                examples_negative="Violates: Neon pink backgrounds or unauthorized gradient schemes",
            ),
            GuidelineRule(
                guideline_id=guideline.id,
                category=RuleCategory.ACCESSIBILITY,
                rule_type=RuleType.MANDATORY,
                severity=RuleSeverity.HIGH,
                title="WCAG AA Contrast Standards",
                instruction="All body text on digital channels must maintain a minimum contrast ratio of 4.5:1 against the background.",
                examples_positive="Approved: High-contrast Charcoal-on-Ivory typography",
                examples_negative="Violates: Light gray text on white background",
            ),
        ]
        for r in rules_data:
            db.add(r)

        # 2. Approved Facts (Evidence Vault for ClaimGuard)
        facts_data = [
            ApprovedFact(
                workspace_id=ws.id,
                title="Phase III Onco-Trial Remission Rate",
                statement="AcuBio-412 achieved an 87.4% overall objective response rate in multi-center Phase III clinical trials.",
                description="Double-blind placebo controlled study with 1,420 randomized participants.",
                source_name="New England Journal of Clinical Medicine (NEJCM)",
                source_url_or_ref="https://doi.org/10.1056/NEJMoa2026412",
                status=FactStatus.VERIFIED,
                expiration_date=datetime(2028, 12, 31, tzinfo=timezone.utc),
                responsible_owner="Dr. Sarah Chen, VP Medical Affairs",
                version="1.0",
                created_by_id=admin_user.id,
            ),
            ApprovedFact(
                workspace_id=ws.id,
                title="Targeted Cellular Uptake Window",
                statement="Nanoparticle drug delivery mechanism achieves cellular localization within 4.2 hours of infusion.",
                description="Pharmacokinetic profiling across cohort B.",
                source_name="AcuHealth Internal Clinical Dossier v4",
                source_url_or_ref="DOC-REF-AH-PK-2026-009",
                status=FactStatus.VERIFIED,
                expiration_date=datetime(2027, 6, 30, tzinfo=timezone.utc),
                responsible_owner="Medical Science Liaison Team",
                version="1.1",
                created_by_id=admin_user.id,
            ),
            ApprovedFact(
                workspace_id=ws.id,
                title="Historic Laboratory Compound Precursor",
                statement="Preclinical precursor compound Alpha-9 demonstrated early enzyme inhibition.",
                description="Historical baseline study now superseded by Phase III formulation.",
                source_name="Archived BioPharma Annals 2021",
                source_url_or_ref="ARCHIVE-2021-99",
                status=FactStatus.EXPIRED,
                expiration_date=datetime(2023, 1, 1, tzinfo=timezone.utc),
                responsible_owner="Former Research Unit",
                version="0.9",
                created_by_id=admin_user.id,
            ),
        ]
        for f in facts_data:
            db.add(f)

        # 3. Terminology Rules
        terms_data = [
            TerminologyRule(
                workspace_id=ws.id,
                term="AcuBio™",
                term_type=TermType.APPROVED_TERM,
                preferred_alternative="AcuBio™",
                context_notes="Must include trademark symbol on first mention in any section or digital asset.",
                severity=RuleSeverity.CRITICAL,
            ),
            TerminologyRule(
                workspace_id=ws.id,
                term="FDA-approved",
                term_type=TermType.PREFERRED_SPELLING,
                preferred_alternative="FDA-cleared",
                context_notes="Under 510(k) pathway, medical diagnostic software is 'FDA-cleared', not 'FDA-approved'.",
                severity=RuleSeverity.CRITICAL,
            ),
            TerminologyRule(
                workspace_id=ws.id,
                term="miracle cure",
                term_type=TermType.PROHIBITED_WORD,
                preferred_alternative="targeted biologic therapy",
                context_notes="Strict legal violation under FTC & FDA marketing guidelines.",
                severity=RuleSeverity.CRITICAL,
            ),
            TerminologyRule(
                workspace_id=ws.id,
                term="side-effect free",
                term_type=TermType.PROHIBITED_WORD,
                preferred_alternative="well-tolerated safety profile",
                context_notes="Therapeutics cannot be claimed as universally without side-effects.",
                severity=RuleSeverity.HIGH,
            ),
            TerminologyRule(
                workspace_id=ws.id,
                term="Individual results may vary",
                term_type=TermType.REQUIRED_PHRASE,
                preferred_alternative="Individual patient clinical responses may vary based on genomic profile",
                context_notes="Mandatory in all direct-to-consumer digital channels.",
                severity=RuleSeverity.MEDIUM,
            ),
        ]
        for t in terms_data:
            db.add(t)

        # 4. Disclaimers
        disclaimers_data = [
            Disclaimer(
                workspace_id=ws.id,
                title="Prescription Therapeutic Notice",
                disclaimer_type=DisclaimerType.MANDATORY,
                statement="Rx only. AcuBio™ is indicated for adult patients with refractory solid tumors. Consult full Prescribing Information including Boxed Warning for severe infusion reactions.",
                target_channels=["landing_page", "print_ad", "digital_pdf"],
                version="2.0",
            ),
            Disclaimer(
                workspace_id=ws.id,
                title="Social Media Terse Disclaimer",
                disclaimer_type=DisclaimerType.CHANNEL_SPECIFIC,
                statement="Important safety info & full prescribing details at: acuhealth.example.com/safety. Rx only.",
                target_channels=["social_media", "twitter", "linkedin"],
                version="1.0",
            ),
        ]
        for d in disclaimers_data:
            db.add(d)

        # 5. Brand Assets (Colors, Logo, Typography)
        assets_data = [
            BrandAsset(
                workspace_id=ws.id,
                name="Primary Brand Color Palette",
                asset_type=AssetType.COLOR_PALETTE,
                file_url="local://palette-brand.json",
                file_name="brand-palette.json",
                file_size_bytes=1024,
                mime_type="application/json",
                meta_data={
                    "primary": "#183B2B",
                    "secondary": "#081C15",
                    "accent": "#C87D55",
                    "neutral": "#FDFBF7",
                    "dark": "#0F1412",
                },
                uploaded_by_id=admin_user.id,
            ),
            BrandAsset(
                workspace_id=ws.id,
                name="Corporate Master Logo Vector",
                asset_type=AssetType.LOGO,
                file_url="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=60",
                file_name="acubio-logo-master.svg",
                file_size_bytes=48200,
                mime_type="image/svg+xml",
                meta_data={"min_width_px": 120, "clearspace_ratio": "0.5x"},
                uploaded_by_id=admin_user.id,
            ),
            BrandAsset(
                workspace_id=ws.id,
                name="Corporate Typography Specification",
                asset_type=AssetType.TYPOGRAPHY,
                file_url="local://typography-specs.json",
                file_name="typography.json",
                file_size_bytes=512,
                mime_type="application/json",
                meta_data={
                    "heading_font": "Inter, sans-serif",
                    "body_font": "Inter, sans-serif",
                    "code_font": "JetBrains Mono, monospace",
                },
                uploaded_by_id=admin_user.id,
            ),
        ]
        for a in assets_data:
            db.add(a)

        db.commit()

    # Second Workspace: EcoSphere Sustainable Goods
    ws2 = get_workspace_by_slug(db, "ecosphere-goods")
    if not ws2:
        ws2 = Workspace(
            name="EcoSphere Consumer Goods",
            slug="ecosphere-goods",
            description="Certified B-Corp consumer packaging and circular sustainable household products.",
            industry="Consumer Goods & Retail",
            website="https://ecosphere.example.com",
            is_active=True,
            created_by_id=admin_user.id,
        )
        db.add(ws2)
        db.commit()
        db.refresh(ws2)
        assign_workspace_member(db, ws2.id, admin_user.id, WorkspaceRole.BRAND_MANAGER)

        f2 = ApprovedFact(
            workspace_id=ws2.id,
            title="Post-Consumer Recycled Content",
            statement="EcoSphere bottle packaging is composed of 100% ocean-bound post-consumer recycled HDPE plastic.",
            source_name="Global Circularity Audit Report 2026",
            source_url_or_ref="https://audit.circularity.org/reports/ecosphere-2026",
            status=FactStatus.VERIFIED,
            responsible_owner="Elena Vance, Head of Sustainability",
            created_by_id=admin_user.id,
        )
        db.add(f2)
        db.commit()

    # Ensure seeded governance demo accounts are assigned to default workspaces
    if ws:
        if manager_user:
            assign_workspace_member(db, ws.id, manager_user.id, WorkspaceRole.BRAND_MANAGER)
        if creator_user:
            assign_workspace_member(db, ws.id, creator_user.id, WorkspaceRole.CONTENT_CREATOR)
        if reviewer_user:
            assign_workspace_member(db, ws.id, reviewer_user.id, WorkspaceRole.REVIEWER)
    if ws2 and manager_user:
        assign_workspace_member(db, ws2.id, manager_user.id, WorkspaceRole.BRAND_MANAGER)

