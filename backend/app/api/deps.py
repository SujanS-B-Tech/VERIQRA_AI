from typing import Generator, List, Callable
from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.core.errors import UnauthorizedError, ForbiddenError
from app.models.user import User, UserRole
from app.services.user_service import get_user_by_id

security_scheme = HTTPBearer(auto_error=False)


def get_db() -> Generator[Session, None, None]:
    """Dependency that yields a database session and safely closes it upon completion."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Validates JWT bearer token and injects the authenticated user model.
    Rejects missing, expired, or tampered tokens.
    """
    if not credentials or not credentials.credentials:
        raise UnauthorizedError("Authentication token is missing. Please log in.")
    
    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload:
        raise UnauthorizedError("Authentication token is invalid or has expired.")
    
    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Token payload is malformed.")
    
    user = get_user_by_id(db, user_id)
    if not user:
        raise UnauthorizedError("User associated with this token no longer exists.")
    
    if not user.is_active:
        raise ForbiddenError("User account is deactivated.")
    
    return user


def require_role(*allowed_roles: UserRole) -> Callable[[User], User]:
    """
    Factory dependency for role-based authorization.
    Verifies that the authenticated user possesses at least one of the permitted roles.
    """
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            role_names = ", ".join(r.value for r in allowed_roles)
            raise ForbiddenError(f"Access denied. Requires one of the following roles: [{role_names}].")
        return current_user

    return role_checker
