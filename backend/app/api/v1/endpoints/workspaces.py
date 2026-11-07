import os
import uuid
import shutil
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, require_role
from app.core.errors import BadRequestError, ForbiddenError, ResourceNotFoundError
from app.models.user import User, UserRole
from app.models.workspace import WorkspaceRole, FactStatus, AssetType
from app.schemas.workspace import (
    WorkspaceCreateRequest,
    WorkspaceUpdateRequest,
    WorkspaceMemberAssignRequest,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    BrandGuidelineCreateRequest,
    BrandGuidelineResponse,
    GuidelineRuleCreateRequest,
    GuidelineRuleResponse,
    ApprovedFactCreateRequest,
    ApprovedFactUpdateRequest,
    ApprovedFactResponse,
    TerminologyRuleCreateRequest,
    TerminologyRuleUpdateRequest,
    TerminologyRuleResponse,
    DisclaimerCreateRequest,
    DisclaimerUpdateRequest,
    DisclaimerResponse,
    BrandAssetCreateRequest,
    BrandAssetResponse,
)
from app.services import workspace_service, user_service

router = APIRouter()

UPLOAD_DIR = os.path.join(os.getcwd(), "uploads", "workspaces")
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".svg", ".webp", ".pdf", ".docx", ".json"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def serialize_workspace(db: Session, ws) -> WorkspaceResponse:
    """Helper to compute counts and serialize workspace model."""
    members_count = len(ws.members) if ws.members else 0
    guidelines_count = len(ws.guidelines) if ws.guidelines else 0
    facts_count = len(ws.facts) if ws.facts else 0
    terms_count = len(ws.terms) if ws.terms else 0
    disclaimers_count = len(ws.disclaimers) if ws.disclaimers else 0
    assets_count = len(ws.assets) if ws.assets else 0

    return WorkspaceResponse(
        id=ws.id,
        name=ws.name,
        slug=ws.slug,
        description=ws.description,
        industry=ws.industry,
        website=ws.website,
        is_active=ws.is_active,
        created_by_id=ws.created_by_id,
        created_at=ws.created_at,
        updated_at=ws.updated_at,
        members_count=members_count,
        guidelines_count=guidelines_count,
        facts_count=facts_count,
        terms_count=terms_count,
        disclaimers_count=disclaimers_count,
        assets_count=assets_count,
    )


# --- Workspace Endpoints ---

@router.get("", response_model=List[WorkspaceResponse], summary="List accessible workspaces")
def list_workspaces(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[WorkspaceResponse]:
    workspaces = workspace_service.get_accessible_workspaces(db, current_user)
    return [serialize_workspace(db, ws) for ws in workspaces]


@router.post("", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED, summary="Create a new brand workspace")
def create_workspace(
    data: WorkspaceCreateRequest,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.BRAND_MANAGER)),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    ws = workspace_service.create_workspace(db, data, current_user)
    return serialize_workspace(db, ws)


@router.get("/{workspace_id}", response_model=WorkspaceResponse, summary="Retrieve workspace details")
def get_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    ws = workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    return serialize_workspace(db, ws)


@router.patch("/{workspace_id}", response_model=WorkspaceResponse, summary="Update workspace details")
def update_workspace(
    workspace_id: str,
    data: WorkspaceUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    ws = workspace_service.update_workspace(db, workspace_id, data)
    return serialize_workspace(db, ws)


@router.patch("/{workspace_id}/archive", response_model=WorkspaceResponse, summary="Archive / deactivate workspace")
def archive_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    ws = workspace_service.update_workspace(db, workspace_id, WorkspaceUpdateRequest(is_active=False))
    return serialize_workspace(db, ws)


# --- Workspace Membership Endpoints ---

@router.get("/{workspace_id}/members", response_model=List[WorkspaceMemberResponse], summary="List workspace members")
def list_workspace_members(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[WorkspaceMemberResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    members = workspace_service.get_workspace_members(db, workspace_id)
    return [WorkspaceMemberResponse.model_validate(m) for m in members]


@router.post("/{workspace_id}/members", response_model=WorkspaceMemberResponse, summary="Assign member to workspace")
def assign_member(
    workspace_id: str,
    data: WorkspaceMemberAssignRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceMemberResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    user_target = user_service.get_user_by_id(db, data.user_id)
    if not user_target:
        raise ResourceNotFoundError("User", data.user_id)

    member = workspace_service.assign_workspace_member(db, workspace_id, data.user_id, data.role)
    return WorkspaceMemberResponse.model_validate(member)


@router.delete("/{workspace_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Remove member from workspace")
def remove_member(
    workspace_id: str,
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    workspace_service.remove_workspace_member(db, workspace_id, user_id)
    return None


# --- Guidelines Endpoints ---

@router.get("/{workspace_id}/guidelines", response_model=List[BrandGuidelineResponse], summary="List brand guidelines")
def list_guidelines(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[BrandGuidelineResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    guidelines = workspace_service.get_workspace_guidelines(db, workspace_id)
    return [BrandGuidelineResponse.model_validate(g) for g in guidelines]


@router.post("/{workspace_id}/guidelines", response_model=BrandGuidelineResponse, status_code=status.HTTP_201_CREATED, summary="Create brand guideline")
def create_guideline(
    workspace_id: str,
    data: BrandGuidelineCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BrandGuidelineResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    guideline = workspace_service.create_guideline(db, workspace_id, data, current_user)
    return BrandGuidelineResponse.model_validate(guideline)


@router.post("/{workspace_id}/guidelines/{guideline_id}/rules", response_model=GuidelineRuleResponse, status_code=status.HTTP_201_CREATED, summary="Add rule to guideline")
def add_rule(
    workspace_id: str,
    guideline_id: str,
    data: GuidelineRuleCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GuidelineRuleResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    rule = workspace_service.add_guideline_rule(db, guideline_id, data)
    return GuidelineRuleResponse.model_validate(rule)


# --- Approved Facts Endpoints (Evidence Repository for ClaimGuard) ---

@router.get("/{workspace_id}/facts", response_model=List[ApprovedFactResponse], summary="List approved facts")
def list_facts(
    workspace_id: str,
    only_verified: bool = Query(False, description="Filter strictly for active verified facts"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ApprovedFactResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    facts = workspace_service.get_workspace_facts(db, workspace_id, only_verified=only_verified)
    
    # Enrich with is_valid helper
    result = []
    for f in facts:
        f_resp = ApprovedFactResponse.model_validate(f)
        f_resp.is_valid = f.is_currently_valid()
        result.append(f_resp)
    return result


@router.post("/{workspace_id}/facts", response_model=ApprovedFactResponse, status_code=status.HTTP_201_CREATED, summary="Create approved fact")
def create_fact(
    workspace_id: str,
    data: ApprovedFactCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovedFactResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    fact = workspace_service.create_approved_fact(db, workspace_id, data, current_user)
    resp = ApprovedFactResponse.model_validate(fact)
    resp.is_valid = fact.is_currently_valid()
    return resp


@router.patch("/{workspace_id}/facts/{fact_id}", response_model=ApprovedFactResponse, summary="Update approved fact")
def update_fact(
    workspace_id: str,
    fact_id: str,
    data: ApprovedFactUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApprovedFactResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    fact = workspace_service.update_approved_fact(db, fact_id, data)
    resp = ApprovedFactResponse.model_validate(fact)
    resp.is_valid = fact.is_currently_valid()
    return resp


@router.delete("/{workspace_id}/facts/{fact_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete approved fact")
def delete_fact(
    workspace_id: str,
    fact_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    workspace_service.delete_approved_fact(db, fact_id)
    return None


# --- Terminology Endpoints ---

@router.get("/{workspace_id}/terms", response_model=List[TerminologyRuleResponse], summary="List terminology rules")
def list_terms(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TerminologyRuleResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    terms = workspace_service.get_workspace_terms(db, workspace_id)
    return [TerminologyRuleResponse.model_validate(t) for t in terms]


@router.post("/{workspace_id}/terms", response_model=TerminologyRuleResponse, status_code=status.HTTP_201_CREATED, summary="Create terminology rule")
def create_term(
    workspace_id: str,
    data: TerminologyRuleCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TerminologyRuleResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    term = workspace_service.create_terminology_rule(db, workspace_id, data)
    return TerminologyRuleResponse.model_validate(term)


@router.patch("/{workspace_id}/terms/{term_id}", response_model=TerminologyRuleResponse, summary="Update terminology rule")
def update_term(
    workspace_id: str,
    term_id: str,
    data: TerminologyRuleUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TerminologyRuleResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    term = workspace_service.update_terminology_rule(db, term_id, data)
    return TerminologyRuleResponse.model_validate(term)


@router.delete("/{workspace_id}/terms/{term_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete terminology rule")
def delete_term(
    workspace_id: str,
    term_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    workspace_service.delete_terminology_rule(db, term_id)
    return None


# --- Disclaimers Endpoints ---

@router.get("/{workspace_id}/disclaimers", response_model=List[DisclaimerResponse], summary="List disclaimers")
def list_disclaimers(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DisclaimerResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    disclaimers = workspace_service.get_workspace_disclaimers(db, workspace_id)
    return [DisclaimerResponse.model_validate(d) for d in disclaimers]


@router.post("/{workspace_id}/disclaimers", response_model=DisclaimerResponse, status_code=status.HTTP_201_CREATED, summary="Create disclaimer")
def create_disclaimer(
    workspace_id: str,
    data: DisclaimerCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DisclaimerResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    disclaimer = workspace_service.create_disclaimer(db, workspace_id, data)
    return DisclaimerResponse.model_validate(disclaimer)


@router.patch("/{workspace_id}/disclaimers/{disclaimer_id}", response_model=DisclaimerResponse, summary="Update disclaimer")
def update_disclaimer(
    workspace_id: str,
    disclaimer_id: str,
    data: DisclaimerUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DisclaimerResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    disclaimer = workspace_service.update_disclaimer(db, disclaimer_id, data)
    return DisclaimerResponse.model_validate(disclaimer)


@router.delete("/{workspace_id}/disclaimers/{disclaimer_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete disclaimer")
def delete_disclaimer(
    workspace_id: str,
    disclaimer_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    workspace_service.delete_disclaimer(db, disclaimer_id)
    return None


# --- Brand Assets Endpoints & Safe Upload ---

@router.get("/{workspace_id}/assets", response_model=List[BrandAssetResponse], summary="List brand assets")
def list_assets(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[BrandAssetResponse]:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)
    assets = workspace_service.get_workspace_assets(db, workspace_id)
    return [BrandAssetResponse.model_validate(a) for a in assets]


@router.post("/{workspace_id}/assets", response_model=BrandAssetResponse, status_code=status.HTTP_201_CREATED, summary="Create brand asset record")
def create_asset_record(
    workspace_id: str,
    data: BrandAssetCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BrandAssetResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    asset = workspace_service.create_brand_asset(db, workspace_id, data, current_user)
    return BrandAssetResponse.model_validate(asset)


@router.post("/{workspace_id}/assets/upload", response_model=BrandAssetResponse, status_code=status.HTTP_201_CREATED, summary="Safe file upload for brand assets")
async def upload_asset_file(
    workspace_id: str,
    name: str = Form(...),
    asset_type: AssetType = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BrandAssetResponse:
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)

    # Validate file extension
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise BadRequestError(f"Unsupported file type '{ext}'. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}")

    # Prepare storage directory
    ws_upload_dir = os.path.join(UPLOAD_DIR, workspace_id)
    os.makedirs(ws_upload_dir, exist_ok=True)

    safe_filename = f"{uuid.uuid4().hex[:12]}_{os.path.basename(file.filename)}"
    destination_path = os.path.join(ws_upload_dir, safe_filename)

    # Read and validate file size
    contents = await file.read()
    file_size = len(contents)
    if file_size > MAX_FILE_SIZE:
        raise BadRequestError(f"File size exceeds maximum permitted limit of {MAX_FILE_SIZE // (1024 * 1024)} MB.")

    with open(destination_path, "wb") as buffer:
        buffer.write(contents)

    file_url = f"/uploads/workspaces/{workspace_id}/{safe_filename}"

    asset = workspace_service.create_brand_asset(
        db,
        workspace_id,
        BrandAssetCreateRequest(
            name=name,
            asset_type=asset_type,
            file_url=file_url,
            file_name=file.filename or safe_filename,
            file_size_bytes=file_size,
            mime_type=file.content_type or "application/octet-stream",
            meta_data={"original_name": file.filename},
        ),
        current_user,
    )
    return BrandAssetResponse.model_validate(asset)


@router.delete("/{workspace_id}/assets/{asset_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete brand asset")
def delete_asset(
    workspace_id: str,
    asset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workspace_service.check_user_workspace_access(db, workspace_id, current_user, require_manager=True)
    workspace_service.delete_brand_asset(db, asset_id)
    return None

