from datetime import datetime, timezone
from fastapi import APIRouter, Query, status
from app.core.config import settings
from app.core.database import check_database_connection
from app.core.errors import BadRequestError, ResourceNotFoundError
from app.schemas.health import HealthResponse, DatabaseHealthStatus, SystemInfo

router = APIRouter()


@router.get("", response_model=HealthResponse, summary="System Health & Diagnostic Status")
def get_health_status() -> HealthResponse:
    """
    Checks backend service status, measures database round-trip latency,
    and returns platform metadata and active module statuses.
    """
    db_status_dict = check_database_connection()
    is_connected = db_status_dict["status"] == "connected"
    
    overall_status = "healthy" if is_connected else "degraded"

    return HealthResponse(
        status=overall_status,
        timestamp=datetime.now(timezone.utc),
        system=SystemInfo(
            project_name=settings.PROJECT_NAME,
            tagline=settings.TAGLINE,
            version=settings.VERSION,
            environment=settings.ENVIRONMENT,
            debug=settings.DEBUG,
        ),
        database=DatabaseHealthStatus(
            status=db_status_dict["status"],
            dialect=db_status_dict["dialect"],
            latency_ms=db_status_dict["latency_ms"],
            error=db_status_dict["error"],
        ),
        modules={
            "module_1_foundation": "active",
            "module_2_auth": "pending",
            "module_3_guidelines": "pending",
            "module_4_submission": "pending",
            "module_5_claimguard": "pending",
            "module_6_repair": "pending",
            "module_7_review": "pending",
            "module_8_audit": "pending",
            "module_9_passport": "pending",
            "module_10_intelligence": "pending",
            "module_11_visual_governance": "pending",
        },
    )


@router.get("/ready", summary="Readiness Probe")
def get_readiness():
    """Kubernetes / cloud readiness probe to ensure DB and app are responsive."""
    db_status = check_database_connection()
    if db_status["status"] != "connected":
        return {
            "ready": False,
            "database": db_status["status"],
            "error": db_status["error"],
        }
    return {
        "ready": True,
        "database": db_status["status"],
        "dialect": db_status["dialect"],
    }


@router.get("/simulate-error", summary="Simulate Handled Error for Verification")
def simulate_error(error_type: str = Query("bad_request", enum=["bad_request", "not_found", "unhandled"])):
    """
    Diagnostic endpoint that triggers simulated errors to verify
    centralized error formatting and HTTP status codes.
    """
    if error_type == "not_found":
        raise ResourceNotFoundError("VerificationDocument", "sample-uuid-001")
    elif error_type == "bad_request":
        raise BadRequestError("Simulated bad request for validation testing.", details={"parameter": "error_type"})
    else:
        # Deliberately raise unhandled exception to test 500 handler
        raise RuntimeError("Simulated unhandled runtime exception.")

