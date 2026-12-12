import json
from typing import List, Union
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_DEV_SECRET = "veriqra-ai-secret-key-development-environment-replace-in-production"


class Settings(BaseSettings):
    PROJECT_NAME: str = "Veriqra AI"
    TAGLINE: str = "Intelligence Behind Brand Integrity."
    COMPANY_NAME: str = "PHILPZO"
    COMPANY_TAGLINE: str = "THINK BEYOND. CREATE BEYOND."
    VERSION: str = "1.0.0"
    RULE_ENGINE_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    SEED_DEMO_DATA: bool = True
    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_PASSWORD: str = ""
    INITIAL_ADMIN_FULL_NAME: str = "Organization Admin"

    API_V1_STR: str = "/api/v1"

    # CORS origins
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if v.startswith("[") and v.endswith("]"):
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return []

    # Database
    DATABASE_URL: str = "sqlite:///./veriqra_dev.db"

    # Security
    SECRET_KEY: str = _DEFAULT_DEV_SECRET
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    LOGIN_RATE_LIMIT_MAX_ATTEMPTS: int = 25
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: int = 60

    # Document Ingestion & Storage Settings
    MAX_SUBMISSION_FILE_SIZE: int = 20 * 1024 * 1024  # 20 MB max file size
    MAX_TEXT_SUBMISSION_CHARS: int = 250_000
    SUBMISSION_UPLOAD_DIR: str = "uploads/submissions"
    ALLOWED_SUBMISSION_EXTENSIONS: List[str] = [
        ".pdf",
        ".docx",
        ".txt",
        ".md",
        ".png",
        ".jpg",
        ".jpeg",
        ".webp",
    ]

    # Workspace Brand Asset Storage Settings
    MAX_ASSET_FILE_SIZE: int = 10 * 1024 * 1024  # 10 MB max asset size
    WORKSPACE_UPLOAD_DIR: str = "uploads/workspaces"
    ALLOWED_ASSET_EXTENSIONS: List[str] = [
        ".png",
        ".jpg",
        ".jpeg",
        ".svg",
        ".webp",
        ".pdf",
        ".docx",
        ".json",
    ]

    # Future AI & OCR Integration Readiness (Module 5+)
    AI_PROVIDER: str = "none"
    OCR_ENABLED: bool = True

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        env = self.ENVIRONMENT.lower().strip()
        if env == "production":
            if self.SECRET_KEY == _DEFAULT_DEV_SECRET or len(self.SECRET_KEY.strip()) < 32:
                raise ValueError(
                    "Production startup blocked: SECRET_KEY must be overridden with a strong secret (>= 32 chars)."
                )
            if self.DEBUG:
                raise ValueError(
                    "Production startup blocked: DEBUG must be False in production environment."
                )
            self.SEED_DEMO_DATA = False
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()

