from fastapi import APIRouter
from app.api.v1.endpoints import health, auth, workspaces, submissions, governance

api_router = APIRouter()
api_router.include_router(health.router, prefix="/health", tags=["Health & Diagnostics"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & User Management"])
api_router.include_router(workspaces.router, prefix="/workspaces", tags=["Brand Workspaces & Guidelines"])
api_router.include_router(
    submissions.router,
    prefix="/workspaces/{workspace_id}/submissions",
    tags=["Content Submission & Document Ingestion"],
)
api_router.include_router(
    governance.workspace_governance_router,
    prefix="/workspaces/{workspace_id}",
    tags=["Governance Engine (ClaimGuard, Repair, Review, Audit, Passport, Intelligence, Visual)"],
)
api_router.include_router(
    governance.public_passport_router,
    prefix="/passports",
    tags=["Public Approval Passport Verification"],
)
