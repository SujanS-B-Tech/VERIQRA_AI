from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import check_database_connection, engine, SessionLocal, Base
from app.core.errors import register_error_handlers
from app.api.v1.api import api_router
from app.models import user  # Ensure models are imported for metadata
from app.services.user_service import seed_default_users


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and seed demo accounts
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db_session:
        seed_default_users(db_session)
    
    db_health = check_database_connection()
    print(f"[{settings.PROJECT_NAME}] Starting in {settings.ENVIRONMENT} mode...")
    print(f"[{settings.PROJECT_NAME}] Database status: {db_health['status']} ({db_health['dialect']})")
    print(f"[{settings.PROJECT_NAME}] Default governance user accounts verified.")
    yield
    # Shutdown logic
    print(f"[{settings.PROJECT_NAME}] Shutting down cleanly.")


def create_application() -> FastAPI:
    """Factory function for FastAPI application instance."""
    app = FastAPI(
        title=settings.PROJECT_NAME,
        description=f"{settings.TAGLINE} Enterprise Brand Governance Platform.",
        version=settings.VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
        lifespan=lifespan,
    )

    # Configure CORS middleware
    if settings.BACKEND_CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    # Register centralized exception handlers
    register_error_handlers(app)

    # Mount API routers
    app.include_router(api_router, prefix=settings.API_V1_STR)

    @app.get("/", tags=["Root"])
    def root():
        return {
            "name": settings.PROJECT_NAME,
            "tagline": settings.TAGLINE,
            "version": settings.VERSION,
            "environment": settings.ENVIRONMENT,
            "documentation": "/docs",
            "health": f"{settings.API_V1_STR}/health",
        }

    return app


app = create_application()

