from fastapi import APIRouter
from app.api.v1.endpoints import health, auth

api_router = APIRouter()
api_router.include_router(health.router, prefix="/health", tags=["Health & Diagnostics"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & User Management"])
