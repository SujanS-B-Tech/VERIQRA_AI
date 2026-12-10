import os
import shutil
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Configure isolated temporary SQLite database and upload directories
# BEFORE importing app.* so Settings and SQLAlchemy engine bind to temp paths.
# Keep temp dir on the same drive as backend/ so Windows os.path.relpath works.
_TMP_BASE = Path(__file__).resolve().parent.parent / ".pytest_cache"
_TMP_BASE.mkdir(parents=True, exist_ok=True)
_TEST_TEMP_DIR = Path(tempfile.mkdtemp(prefix="veriqra_pytest_", dir=_TMP_BASE))
_TEST_DB_PATH = _TEST_TEMP_DIR / "veriqra_test.db"
_TEST_SUBMISSION_DIR = _TEST_TEMP_DIR / "uploads" / "submissions"
_TEST_WORKSPACE_DIR = _TEST_TEMP_DIR / "uploads" / "workspaces"

_TEST_SUBMISSION_DIR.mkdir(parents=True, exist_ok=True)
_TEST_WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)

os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH.as_posix()}"
os.environ["SUBMISSION_UPLOAD_DIR"] = str(_TEST_SUBMISSION_DIR)
os.environ["WORKSPACE_UPLOAD_DIR"] = str(_TEST_WORKSPACE_DIR)

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def isolated_test_storage():
    """Ensure schema is initialized in the temp DB and remove temp files after the session."""
    Base.metadata.create_all(bind=engine)
    yield
    engine.dispose()
    shutil.rmtree(_TEST_TEMP_DIR, ignore_errors=True)


@pytest.fixture(scope="session")
def client():
    """Provides a TestClient instance for testing API endpoints."""
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
