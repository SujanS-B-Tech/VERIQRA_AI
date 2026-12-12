import logging
import os
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import check_database_connection, engine, SessionLocal, Base
from app.core.errors import register_error_handlers
from app.api.v1.api import api_router
from app.models import user, workspace, submission, governance  # Ensure all models are imported for metadata
from app.services.user_service import (
    seed_default_users,
    get_user_by_email,
    has_any_admin,
    bootstrap_initial_admin,
)
from app.services.workspace_service import seed_default_workspaces
from app.services.submission_service import seed_default_submissions

logger = logging.getLogger("veriqra.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist, upload directories exist, and seed demo data only outside production
    os.makedirs(settings.SUBMISSION_UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.WORKSPACE_UPLOAD_DIR, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA and settings.ENVIRONMENT.lower().strip() != "production":
        with SessionLocal() as db_session:
            seed_default_users(db_session)
            admin = get_user_by_email(db_session, "sujan@veriqra.ai")
            if admin:
                seed_default_workspaces(db_session, admin)
                seed_default_submissions(db_session, admin)
    if settings.INITIAL_ADMIN_EMAIL.strip() and settings.INITIAL_ADMIN_PASSWORD:
        with SessionLocal() as db_session:
            if not has_any_admin(db_session):
                bootstrap_initial_admin(
                    db_session,
                    email=settings.INITIAL_ADMIN_EMAIL.strip(),
                    password=settings.INITIAL_ADMIN_PASSWORD,
                    full_name=settings.INITIAL_ADMIN_FULL_NAME,
                )

    db_health = check_database_connection()
    logger.info(
        "[%s | %s] Starting in %s mode (DB: %s/%s)",
        settings.COMPANY_NAME,
        settings.PROJECT_NAME,
        settings.ENVIRONMENT,
        db_health["status"],
        db_health["dialect"],
    )
    yield
    # Shutdown logic
    logger.info("[%s] Shutting down cleanly.", settings.PROJECT_NAME)


def create_application() -> FastAPI:
    """Factory function for FastAPI application instance."""
    app = FastAPI(
        title=settings.PROJECT_NAME,
        description=f"{settings.TAGLINE} Enterprise Brand Governance Platform by {settings.COMPANY_NAME}.",
        version=settings.VERSION,
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        openapi_url=f"{settings.API_V1_STR}/openapi.json" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # Configure CORS middleware
    if settings.BACKEND_CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", "Accept"],
        )

    @app.middleware("http")
    async def security_and_timing_middleware(request: Request, call_next):
        start_time = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["X-XSS-Protection"] = "0"
        response.headers["X-Process-Time-Ms"] = str(duration_ms)

        if request.url.path.startswith(f"{settings.API_V1_STR}/auth"):
            response.headers["Cache-Control"] = "no-store"

        return response

    # Register centralized exception handlers
    register_error_handlers(app)

    # Mount API routers
    app.include_router(api_router, prefix=settings.API_V1_STR)

    @app.get("/", tags=["Root"])
    def root():
        return {
            "name": settings.PROJECT_NAME,
            "tagline": settings.TAGLINE,
            "company": settings.COMPANY_NAME,
            "company_tagline": settings.COMPANY_TAGLINE,
            "version": settings.VERSION,
            "environment": settings.ENVIRONMENT,
            "documentation": "/docs" if settings.DEBUG else None,
            "health": f"{settings.API_V1_STR}/health",
        }

    return app


app = create_application()

