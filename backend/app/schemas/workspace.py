from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator
from app.models.workspace import (
    WorkspaceRole,
    RuleCategory,
    RuleType,
    RuleSeverity,
    FactStatus,
    TermType,
    DisclaimerType,
    AssetType,
)
from app.schemas.user import UserResponse


def _validate_http_url(v: Optional[str]) -> Optional[str]:
    if v is None or not v.strip():
        return None
    clean = v.strip()
    if not clean.startswith(("https://", "http://")):
        raise ValueError("URL must start with https:// or http://.")
    return clean


# --- Workspace Schemas ---

class WorkspaceCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    industry: str = Field(default="General", max_length=100)
    website: Optional[str] = Field(None, max_length=255)

    @field_validator("website")
    @classmethod
    def check_website(cls, v: Optional[str]) -> Optional[str]:
        return _validate_http_url(v)


class WorkspaceUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    description: Optional[str] = None
    industry: Optional[str] = Field(None, max_length=100)
    website: Optional[str] = Field(None, max_length=255)
    is_active: Optional[bool] = None

    @field_validator("website")
    @classmethod
    def check_website(cls, v: Optional[str]) -> Optional[str]:
        return _validate_http_url(v)


class WorkspaceMemberAssignRequest(BaseModel):
    user_id: Optional[str] = None
    email: Optional[EmailStr] = None
    role: WorkspaceRole = WorkspaceRole.CONTENT_CREATOR

    @model_validator(mode="after")
    def require_user_identifier(self) -> "WorkspaceMemberAssignRequest":
        if not self.user_id and not self.email:
            raise ValueError("Either user_id or email must be provided.")
        return self


class WorkspaceMemberResponse(BaseModel):
    id: str
    workspace_id: str
    user_id: str
    role: WorkspaceRole
    user: Optional[UserResponse] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkspaceResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: Optional[str] = None
    industry: str
    website: Optional[str] = None
    is_active: bool
    created_by_id: str
    created_at: datetime
    updated_at: datetime
    members_count: int = 0
    guidelines_count: int = 0
    facts_count: int = 0
    terms_count: int = 0
    disclaimers_count: int = 0
    assets_count: int = 0

    model_config = {"from_attributes": True}


# --- Guideline Schemas ---

class GuidelineRuleCreateRequest(BaseModel):
    category: RuleCategory
    rule_type: RuleType
    severity: RuleSeverity = RuleSeverity.MEDIUM
    title: str = Field(..., min_length=2, max_length=255)
    instruction: str = Field(..., min_length=5)
    examples_positive: Optional[str] = None
    examples_negative: Optional[str] = None


class GuidelineRuleResponse(BaseModel):
    id: str
    guideline_id: str
    category: RuleCategory
    rule_type: RuleType
    severity: RuleSeverity
    title: str
    instruction: str
    examples_positive: Optional[str] = None
    examples_negative: Optional[str] = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BrandGuidelineCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    version: str = Field(default="1.0", max_length=50)
    effective_from: Optional[datetime] = None
    effective_to: Optional[datetime] = None
    rules: Optional[List[GuidelineRuleCreateRequest]] = None


class BrandGuidelineResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    version: str
    is_active: bool
    effective_from: datetime
    effective_to: Optional[datetime] = None
    created_by_id: str
    rules: List[GuidelineRuleResponse] = []
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Approved Facts Schemas ---

class ApprovedFactCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    statement: str = Field(..., min_length=5)
    description: Optional[str] = None
    source_name: str = Field(..., min_length=2, max_length=255)
    source_url_or_ref: str = Field(..., min_length=2, max_length=512)
    status: FactStatus = FactStatus.VERIFIED
    expiration_date: Optional[datetime] = None
    responsible_owner: str = Field(..., min_length=2, max_length=255)
    version: str = Field(default="1.0", max_length=50)


class ApprovedFactUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    statement: Optional[str] = Field(None, min_length=5)
    description: Optional[str] = None
    source_name: Optional[str] = Field(None, min_length=2, max_length=255)
    source_url_or_ref: Optional[str] = Field(None, min_length=2, max_length=512)
    status: Optional[FactStatus] = None
    expiration_date: Optional[datetime] = None
    responsible_owner: Optional[str] = Field(None, min_length=2, max_length=255)
    version: Optional[str] = Field(None, max_length=50)


class ApprovedFactResponse(BaseModel):
    id: str
    workspace_id: str
    title: str
    statement: str
    description: Optional[str] = None
    source_name: str
    source_url_or_ref: str
    status: FactStatus
    last_verified_date: Optional[datetime] = None
    expiration_date: Optional[datetime] = None
    responsible_owner: str
    version: str
    is_valid: bool = True
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Terminology Schemas ---

class TerminologyRuleCreateRequest(BaseModel):
    term: str = Field(..., min_length=1, max_length=255)
    term_type: TermType
    preferred_alternative: Optional[str] = Field(None, max_length=255)
    context_notes: Optional[str] = None
    severity: RuleSeverity = RuleSeverity.HIGH


class TerminologyRuleUpdateRequest(BaseModel):
    term: Optional[str] = Field(None, min_length=1, max_length=255)
    term_type: Optional[TermType] = None
    preferred_alternative: Optional[str] = Field(None, max_length=255)
    context_notes: Optional[str] = None
    severity: Optional[RuleSeverity] = None
    is_active: Optional[bool] = None


class TerminologyRuleResponse(BaseModel):
    id: str
    workspace_id: str
    term: str
    term_type: TermType
    preferred_alternative: Optional[str] = None
    context_notes: Optional[str] = None
    severity: RuleSeverity
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Disclaimer Schemas ---

class DisclaimerCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    disclaimer_type: DisclaimerType = DisclaimerType.MANDATORY
    statement: str = Field(..., min_length=5)
    target_channels: Optional[List[str]] = None
    version: str = Field(default="1.0", max_length=50)


class DisclaimerUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    disclaimer_type: Optional[DisclaimerType] = None
    statement: Optional[str] = Field(None, min_length=5)
    target_channels: Optional[List[str]] = None
    version: Optional[str] = Field(None, max_length=50)
    is_active: Optional[bool] = None


class DisclaimerResponse(BaseModel):
    id: str
    workspace_id: str
    title: str
    disclaimer_type: DisclaimerType
    statement: str
    target_channels: Optional[List[str]] = None
    effective_from: datetime
    version: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Asset Schemas ---

class BrandAssetCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    asset_type: AssetType
    file_url: str = Field(..., max_length=512)
    file_name: str = Field(..., max_length=255)
    file_size_bytes: int = 0
    mime_type: str = "application/octet-stream"
    meta_data: Optional[Dict[str, Any]] = None


class BrandAssetResponse(BaseModel):
    id: str
    workspace_id: str
    name: str
    asset_type: AssetType
    file_url: str
    file_name: str
    file_size_bytes: int
    mime_type: str
    meta_data: Optional[Dict[str, Any]] = None
    uploaded_by_id: str
    created_at: datetime

    model_config = {"from_attributes": True}

