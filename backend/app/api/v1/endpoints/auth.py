from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_user, require_role, security_scheme
from app.core.config import settings
from app.core.errors import BadRequestError, UnauthorizedError
from app.core.security import create_access_token, decode_access_token, login_rate_limiter
from app.models.user import User, UserRole, RevokedToken
from app.schemas.user import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    BootstrapStatusResponse,
    BootstrapAdminRequest,
    UserCreateAdminRequest,
    UserRoleUpdateRequest,
    UserStatusUpdateRequest,
    UserProfileUpdateRequest,
)
from app.services import user_service

router = APIRouter()


def _issue_token_response(user: User) -> TokenResponse:
    """Create a JWT access token and build a TokenResponse for the given user."""
    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role.value}
    )
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.get(
    "/bootstrap-status",
    response_model=BootstrapStatusResponse,
    summary="Check whether initial administrator setup is required",
)
def get_bootstrap_status(db: Session = Depends(get_db)) -> BootstrapStatusResponse:
    """Returns whether the platform still needs its first administrator account."""
    return BootstrapStatusResponse(needs_admin_setup=not user_service.has_any_admin(db))


@router.post(
    "/bootstrap-admin",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create the initial administrator account",
)
def bootstrap_admin(
    admin_in: BootstrapAdminRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Creates the first ADMIN account when zero admins exist; rejects with 403 otherwise."""
    new_admin = user_service.bootstrap_initial_admin(
        db,
        email=admin_in.email,
        password=admin_in.password,
        full_name=admin_in.full_name,
    )
    return _issue_token_response(new_admin)


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
def register(
    user_in: UserRegisterRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """
    Public registration endpoint. Allows creating Content Creator or Reviewer accounts.
    Returns access token and user profile for immediate login.
    """
    new_user = user_service.create_user(db, user_in, is_admin_creation=False)
    return _issue_token_response(new_user)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate and obtain JWT token",
)
def login(
    request: Request,
    credentials: UserLoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """
    Authenticates user credentials and issues a signed JWT access token.
    Enforces sliding-window rate limiting on failed login attempts per client IP and email.
    """
    client_host = request.client.host if request.client else "unknown"
    rate_key = f"{client_host}:{credentials.email.lower().strip()}"
    login_rate_limiter.ensure_allowed(
        rate_key,
        max_attempts=settings.LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
        window_seconds=settings.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    )
    try:
        user = user_service.authenticate_user(db, credentials)
    except UnauthorizedError:
        login_rate_limiter.record_failure(rate_key, settings.LOGIN_RATE_LIMIT_WINDOW_SECONDS)
        raise
    login_rate_limiter.clear(rate_key)
    return _issue_token_response(user)


@router.post(
    "/logout",
    summary="Revoke current JWT access token",
)
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Records the active token's jti in the revocation denylist."""
    if credentials and credentials.credentials:
        payload = decode_access_token(credentials.credentials)
        jti = payload.get("jti") if payload else None
        if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
            exp_val = payload.get("exp") if payload else None
            exp_dt = datetime.fromtimestamp(exp_val, tz=timezone.utc) if isinstance(exp_val, (int, float)) else None
            db.add(RevokedToken(jti=jti, user_id=current_user.id, expires_at=exp_dt))
            db.commit()
    return {"message": "Signed out and session token revoked."}


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Retrieve current user profile",
)
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """
    Returns the authenticated user's profile and assigned role.
    """
    return UserResponse.model_validate(current_user)


@router.patch(
    "/profile",
    response_model=UserResponse,
    summary="Update current user display profile",
)
def update_profile(
    profile_in: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Updates full name or avatar URL for the logged-in user."""
    updated = user_service.update_user_profile(
        db,
        current_user.id,
        full_name=profile_in.full_name,
        avatar_url=profile_in.avatar_url,
    )
    return UserResponse.model_validate(updated)


@router.get(
    "/users",
    response_model=List[UserResponse],
    summary="List all users (Admin & Brand Manager)",
)
def list_users(
    _: User = Depends(require_role(UserRole.ADMIN, UserRole.BRAND_MANAGER)),
    db: Session = Depends(get_db),
) -> List[UserResponse]:
    """Retrieves all users across the organization."""
    users = user_service.get_all_users(db)
    return [UserResponse.model_validate(u) for u in users]


@router.post(
    "/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create user with arbitrary role (Admin only)",
)
def create_user_by_admin(
    user_in: UserCreateAdminRequest,
    _: User = Depends(require_role(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Allows administrators to create user accounts with any assigned role."""
    new_user = user_service.create_admin_user(db, user_in)
    return UserResponse.model_validate(new_user)


@router.patch(
    "/users/{user_id}/role",
    response_model=UserResponse,
    summary="Update a user's governance role (Admin only)",
)
def update_role(
    user_id: str,
    role_in: UserRoleUpdateRequest,
    current_user: User = Depends(require_role(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Assigns or updates role for an existing user."""
    if user_id == current_user.id and role_in.role != UserRole.ADMIN:
        raise BadRequestError("Administrators cannot demote their own active administrator role.")
    updated = user_service.update_user_role(db, user_id, role_in.role)
    return UserResponse.model_validate(updated)


@router.patch(
    "/users/{user_id}/status",
    response_model=UserResponse,
    summary="Activate or deactivate a user account (Admin only)",
)
def toggle_status(
    user_id: str,
    status_in: UserStatusUpdateRequest,
    current_user: User = Depends(require_role(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Toggles active status for an existing user account."""
    if user_id == current_user.id and not status_in.is_active:
        raise BadRequestError("Administrators cannot deactivate their own active account.")
    updated = user_service.update_user_status(db, user_id, status_in.is_active)
    return UserResponse.model_validate(updated)


# --- RBAC Verification & Test Endpoints ---

@router.get(
    "/test/admin-only",
    summary="Test endpoint: Admin only",
)
def test_admin_access(current_user: User = Depends(require_role(UserRole.ADMIN))):
    return {"status": "authorized", "role": current_user.role.value, "message": "Admin permissions verified."}


@router.get(
    "/test/brand-manager-only",
    summary="Test endpoint: Brand Manager only",
)
def test_brand_manager_access(current_user: User = Depends(require_role(UserRole.BRAND_MANAGER))):
    return {"status": "authorized", "role": current_user.role.value, "message": "Brand Manager permissions verified."}


@router.get(
    "/test/content-creator-only",
    summary="Test endpoint: Content Creator only",
)
def test_content_creator_access(current_user: User = Depends(require_role(UserRole.CONTENT_CREATOR))):
    return {"status": "authorized", "role": current_user.role.value, "message": "Content Creator permissions verified."}


@router.get(
    "/test/reviewer-only",
    summary="Test endpoint: Reviewer only",
)
def test_reviewer_access(current_user: User = Depends(require_role(UserRole.REVIEWER))):
    return {"status": "authorized", "role": current_user.role.value, "message": "Reviewer permissions verified."}

