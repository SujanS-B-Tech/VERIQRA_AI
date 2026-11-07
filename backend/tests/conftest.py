import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="session")
def client():
    """Provides a TestClient instance for testing API endpoints."""
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
