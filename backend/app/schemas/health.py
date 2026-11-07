from datetime import datetime
from typing import Optional, Dict
from pydantic import BaseModel, Field


class DatabaseHealthStatus(BaseModel):
    status: str = Field(..., description="Connection status: connected or disconnected")
    dialect: str = Field(..., description="SQLAlchemy dialect name (e.g., sqlite, postgresql)")
    latency_ms: float = Field(..., description="Query latency in milliseconds")
    error: Optional[str] = Field(default=None, description="Error detail if disconnected")


class SystemInfo(BaseModel):
    project_name: str
    tagline: str
    version: str
    environment: str
    debug: bool


class HealthResponse(BaseModel):
    status: str = Field(..., description="Overall platform status (healthy, degraded)")
    timestamp: datetime = Field(..., description="Server timestamp in UTC")
    system: SystemInfo
    database: DatabaseHealthStatus
    modules: Dict[str, str] = Field(..., description="Progress status of development modules")

