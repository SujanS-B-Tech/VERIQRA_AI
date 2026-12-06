import enum
from sqlalchemy import Column, String, Boolean, Enum, DateTime
from app.core.database import Base
from app.models.base import TimestampMixin


class UserRole(str, enum.Enum):
    ADMIN = "admin"
    BRAND_MANAGER = "brand_manager"
    CONTENT_CREATOR = "content_creator"
    REVIEWER = "reviewer"


class User(Base, TimestampMixin):
    """
    User entity representing team members and governance stakeholders.
    """
    __tablename__ = "users"

    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.CONTENT_CREATOR, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    avatar_url = Column(String(512), nullable=True)

    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role.value})>"


class RevokedToken(Base, TimestampMixin):
    """Denylist storing JWT IDs (jti) explicitly revoked on sign-out."""
    __tablename__ = "revoked_tokens"

    jti = Column(String(64), unique=True, index=True, nullable=False)
    user_id = Column(String(36), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)

