from typing import List, Optional
from sqlalchemy.orm import Session
from app.core.security import hash_password, verify_password
from app.core.errors import BadRequestError, UnauthorizedError, ForbiddenError, ResourceNotFoundError
from app.models.user import User, UserRole
from app.schemas.user import UserRegisterRequest, UserLoginRequest, UserCreateAdminRequest


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Retrieves a user by lowercase email."""
    return db.query(User).filter(User.email == email.lower().strip()).first()


def get_user_by_id(db: Session, user_id: str) -> Optional[User]:
    """Retrieves a user by unique identifier."""
    return db.query(User).filter(User.id == user_id).first()


def get_all_users(db: Session) -> List[User]:
    """Retrieves all users sorted by creation timestamp."""
    return db.query(User).order_by(User.created_at.desc()).all()


def has_any_admin(db: Session) -> bool:
    """Returns True if at least one administrator account exists."""
    return db.query(User).filter(User.role == UserRole.ADMIN).first() is not None


def bootstrap_initial_admin(
    db: Session,
    email: str,
    password: str,
    full_name: str = "Organization Admin",
) -> User:
    """Create the first active ADMIN account when no administrator exists yet."""
    if has_any_admin(db):
        raise ForbiddenError("Initial administrator has already been configured.")
    resolved_name = (full_name or "").strip() or "Organization Admin"
    return _create_user_record(
        db=db,
        email=email,
        password=password,
        full_name=resolved_name,
        role=UserRole.ADMIN,
    )


def _create_user_record(
    db: Session,
    email: str,
    password: str,
    full_name: str,
    role: UserRole,
) -> User:
    """Create and persist a new user after checking email uniqueness."""
    clean_email = email.lower().strip()
    if get_user_by_email(db, clean_email):
        raise BadRequestError("A user with this email already exists.")

    new_user = User(
        email=clean_email,
        full_name=full_name.strip(),
        hashed_password=hash_password(password),
        role=role,
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


def create_user(
    db: Session,
    user_in: UserRegisterRequest,
    is_admin_creation: bool = False,
) -> User:
    """
    Creates a new user after validating uniqueness and role assignment policies.
    Public registration cannot claim ADMIN or BRAND_MANAGER roles.
    """
    assigned_role = user_in.role or UserRole.CONTENT_CREATOR
    if not is_admin_creation and assigned_role in [UserRole.ADMIN, UserRole.BRAND_MANAGER]:
        raise ForbiddenError("Administrator and Brand Manager privileges cannot be assigned via public registration.")

    return _create_user_record(
        db=db,
        email=user_in.email,
        password=user_in.password,
        full_name=user_in.full_name,
        role=assigned_role,
    )


def create_admin_user(db: Session, user_in: UserCreateAdminRequest) -> User:
    """Creates a user with arbitrary role as permitted to administrators."""
    return _create_user_record(
        db=db,
        email=user_in.email,
        password=user_in.password,
        full_name=user_in.full_name,
        role=user_in.role,
    )


def authenticate_user(db: Session, credentials: UserLoginRequest) -> User:
    """
    Authenticates a user by email and password.
    Returns the user instance or raises standardized security exceptions.
    """
    clean_email = credentials.email.lower().strip()
    user = get_user_by_email(db, clean_email)
    
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise UnauthorizedError("Invalid email or password.")
    
    if not user.is_active:
        raise ForbiddenError("Account has been deactivated. Please contact a platform administrator.")
    
    return user


def update_user_role(db: Session, user_id: str, new_role: UserRole) -> User:
    """Updates the governance role of a user."""
    user = get_user_by_id(db, user_id)
    if not user:
        raise ResourceNotFoundError("User", user_id)
    
    user.role = new_role
    db.commit()
    db.refresh(user)
    return user


def update_user_status(db: Session, user_id: str, is_active: bool) -> User:
    """Activates or deactivates a user account."""
    user = get_user_by_id(db, user_id)
    if not user:
        raise ResourceNotFoundError("User", user_id)
    
    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user


def update_user_profile(
    db: Session,
    user_id: str,
    full_name: Optional[str] = None,
    avatar_url: Optional[str] = None,
) -> User:
    """Updates user display profile attributes."""
    user = get_user_by_id(db, user_id)
    if not user:
        raise ResourceNotFoundError("User", user_id)
    
    if full_name is not None:
        user.full_name = full_name.strip()
    if avatar_url is not None:
        user.avatar_url = avatar_url.strip()
        
    db.commit()
    db.refresh(user)
    return user


def seed_default_users(db: Session) -> None:
    """
    Idempotently seeds standard demo users covering all 4 governance roles
    for rapid testing and evaluation.
    """
    default_accounts = [
        {
            "email": "sujan@veriqra.ai",
            "full_name": "Sujan S",
            "password": "Password123!",
            "role": UserRole.ADMIN,
        },
        {
            "email": "manager@veriqra.ai",
            "full_name": "Elena Vance (Brand Manager)",
            "password": "Password123!",
            "role": UserRole.BRAND_MANAGER,
        },
        {
            "email": "creator@veriqra.ai",
            "full_name": "Marcus Reid (Content Creator)",
            "password": "Password123!",
            "role": UserRole.CONTENT_CREATOR,
        },
        {
            "email": "reviewer@veriqra.ai",
            "full_name": "Dr. Sarah Chen (Reviewer)",
            "password": "Password123!",
            "role": UserRole.REVIEWER,
        },
    ]

    for acc in default_accounts:
        existing = get_user_by_email(db, acc["email"])
        if not existing:
            user = User(
                email=acc["email"],
                full_name=acc["full_name"],
                hashed_password=hash_password(acc["password"]),
                role=acc["role"],
                is_active=True,
            )
            db.add(user)
    db.commit()

