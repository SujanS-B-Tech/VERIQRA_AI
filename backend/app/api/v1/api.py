from fastapi import APIRouter
from app.api.v1.endpoints import health, auth, workspaces, submissions

api_router = APIRouter()
api_router.include_router(health.router, prefix="/health", tags=["Health & Diagnostics"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & User Management"])
api_router.include_router(workspaces.router, prefix="/workspaces", tags=["Brand Workspaces & Guidelines"])
api_router.include_router(
    submissions.router,
    prefix="/workspaces/{workspace_id}/submissions",
    tags=["Content Submission & Document Ingestion"],
)
