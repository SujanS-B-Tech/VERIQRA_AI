import uuid
import pytest
from app.core.security import create_access_token


def test_seed_accounts_exist_and_can_login(client):
    """Verifies that the default seeded admin account can log in."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "sujan@veriqra.ai", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "sujan@veriqra.ai"
    assert data["user"]["role"] == "admin"
    assert data["user"]["is_active"] is True


def test_successful_registration(client):
    """Verifies successful registration of a content creator."""
    unique_email = f"creator_{uuid.uuid4().hex[:8]}@veriqra.ai"
    payload = {
        "email": unique_email,
        "password": "SecurePassword123!",
        "full_name": "Test Creator",
        "role": "content_creator",
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == unique_email
    assert data["user"]["role"] == "content_creator"


def test_duplicate_email_registration(client):
    """Verifies duplicate registration attempt is rejected with 400."""
    payload = {
        "email": "sujan@veriqra.ai",
        "password": "Password123!",
        "full_name": "Duplicate Sujan",
        "role": "content_creator",
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 400
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "BAD_REQUEST"


def test_prevent_admin_self_assignment_on_register(client):
    """Verifies public registration cannot claim admin or brand manager role."""
    unique_email = f"sneaky_{uuid.uuid4().hex[:8]}@veriqra.ai"
    payload = {
        "email": unique_email,
        "password": "SecurePassword123!",
        "full_name": "Sneaky Admin",
        "role": "admin",
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 403
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "FORBIDDEN"


def test_login_invalid_password(client):
    """Verifies login failure with incorrect password returns 401."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "sujan@veriqra.ai", "password": "WrongPassword123!"},
    )
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "UNAUTHORIZED"


def test_login_nonexistent_user(client):
    """Verifies login with non-existent user returns 401 without leaking existence."""
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "does_not_exist@veriqra.ai", "password": "Password123!"},
    )
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "UNAUTHORIZED"


def test_protected_me_without_token(client):
    """Verifies accessing /auth/me without authorization token returns 401."""
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "UNAUTHORIZED"


def test_protected_me_with_invalid_token(client):
    """Verifies accessing /auth/me with bogus token returns 401."""
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.token.string"},
    )
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "UNAUTHORIZED"


def test_protected_me_with_valid_token(client):
    """Verifies accessing /auth/me with valid JWT token succeeds."""
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "manager@veriqra.ai", "password": "Password123!"},
    )
    token = login_res.json()["access_token"]

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "manager@veriqra.ai"
    assert data["role"] == "brand_manager"


def test_admin_rbac_permissions(client):
    """Verifies that Admin can access admin endpoints and manage users."""
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "sujan@veriqra.ai", "password": "Password123!"},
    )
    admin_token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # 1. Admin test endpoint
    res = client.get("/api/v1/auth/test/admin-only", headers=headers)
    assert res.status_code == 200

    # 2. List all users
    res = client.get("/api/v1/auth/users", headers=headers)
    assert res.status_code == 200
    users = res.json()
    assert len(users) >= 4

    # 3. Create a user via Admin API
    unique_promoted = f"promoted_{uuid.uuid4().hex[:8]}@veriqra.ai"
    new_user_res = client.post(
        "/api/v1/auth/users",
        headers=headers,
        json={
            "email": unique_promoted,
            "password": "Password123!",
            "full_name": "Promoted Member",
            "role": "content_creator",
        },
    )
    assert new_user_res.status_code == 201
    created_id = new_user_res.json()["id"]

    # 4. Admin updates user role
    role_res = client.patch(
        f"/api/v1/auth/users/{created_id}/role",
        headers=headers,
        json={"role": "reviewer"},
    )
    assert role_res.status_code == 200
    assert role_res.json()["role"] == "reviewer"


def test_role_based_access_control_rejections(client):
    """Verifies that non-admin accounts are rejected from admin operations with 403."""
    # Login as Creator
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "creator@veriqra.ai", "password": "Password123!"},
    )
    creator_token = login_res.json()["access_token"]
    creator_headers = {"Authorization": f"Bearer {creator_token}"}

    # Content creator can access content creator endpoint
    res = client.get("/api/v1/auth/test/content-creator-only", headers=creator_headers)
    assert res.status_code == 200

    # Content creator cannot access Admin endpoint
    res = client.get("/api/v1/auth/test/admin-only", headers=creator_headers)
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "FORBIDDEN"

    # Content creator cannot list all users
    res = client.get("/api/v1/auth/users", headers=creator_headers)
    assert res.status_code == 403

    # Reviewer role verification
    rev_res = client.post(
        "/api/v1/auth/login",
        json={"email": "reviewer@veriqra.ai", "password": "Password123!"},
    )
    rev_token = rev_res.json()["access_token"]
    rev_headers = {"Authorization": f"Bearer {rev_token}"}

    # Reviewer can access reviewer endpoint
    res = client.get("/api/v1/auth/test/reviewer-only", headers=rev_headers)
    assert res.status_code == 200

    # Reviewer cannot access brand manager endpoint
    res = client.get("/api/v1/auth/test/brand-manager-only", headers=rev_headers)
    assert res.status_code == 403


def test_deactivated_user_cannot_login(client):
    """Verifies that deactivated users are blocked from login with 403."""
    # 1. Admin logs in
    admin_res = client.post(
        "/api/v1/auth/login",
        json={"email": "sujan@veriqra.ai", "password": "Password123!"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_res.json()['access_token']}"}

    # 2. Admin creates a user to deactivate
    unique_deact = f"deact_{uuid.uuid4().hex[:8]}@veriqra.ai"
    create_res = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": unique_deact,
            "password": "Password123!",
            "full_name": "Temporary User",
            "role": "content_creator",
        },
    )
    assert create_res.status_code == 201
    user_id = create_res.json()["id"]

    # 3. Admin deactivates user
    deact_res = client.patch(
        f"/api/v1/auth/users/{user_id}/status",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deact_res.status_code == 200
    assert deact_res.json()["is_active"] is False

    # 4. Deactivated user attempts login
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": unique_deact, "password": "Password123!"},
    )
    assert login_res.status_code == 403
    assert login_res.json()["error"]["code"] == "FORBIDDEN"


def test_bootstrap_status_when_admin_exists(client):
    """Verifies /bootstrap-status reports needs_admin_setup=False when an admin exists."""
    response = client.get("/api/v1/auth/bootstrap-status")
    assert response.status_code == 200
    assert response.json() == {"needs_admin_setup": False}


def test_bootstrap_admin_forbidden_when_admin_exists(client):
    """Verifies /bootstrap-admin returns 403 when an admin account already exists."""
    response = client.post(
        "/api/v1/auth/bootstrap-admin",
        json={
            "email": f"extra_admin_{uuid.uuid4().hex[:8]}@veriqra.ai",
            "password": "SecurePassword123!",
            "full_name": "Extra Admin",
        },
    )
    assert response.status_code == 403
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "FORBIDDEN"


def test_bootstrap_initial_admin_when_empty():
    """Verifies bootstrap flow on an empty DB: service + /bootstrap-status + /bootstrap-admin."""
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.api.deps import get_db
    from app.core.database import Base
    from app.core.errors import ForbiddenError
    from app.main import app
    from app.models.user import UserRole
    from app.services.user_service import bootstrap_initial_admin, has_any_admin

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # 1. Service-level bootstrap on empty DB
    with TestingSessionLocal() as db:
        assert has_any_admin(db) is False
        admin = bootstrap_initial_admin(
            db,
            email="first.admin@veriqra.ai",
            password="SecurePassword123!",
            full_name="First Org Admin",
        )
        assert admin.email == "first.admin@veriqra.ai"
        assert admin.role == UserRole.ADMIN
        assert admin.is_active is True
        assert has_any_admin(db) is True

        with pytest.raises(ForbiddenError):
            bootstrap_initial_admin(
                db,
                email="second.admin@veriqra.ai",
                password="SecurePassword123!",
                full_name="Second Admin",
            )

    # 2. Endpoint-level /bootstrap-status and /bootstrap-admin on a fresh empty DB
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        endpoint_client = TestClient(app, raise_server_exceptions=False)
        status_res = endpoint_client.get("/api/v1/auth/bootstrap-status")
        assert status_res.status_code == 200
        assert status_res.json() == {"needs_admin_setup": True}

        create_res = endpoint_client.post(
            "/api/v1/auth/bootstrap-admin",
            json={
                "email": "render.admin@veriqra.ai",
                "password": "SecurePassword123!",
                "full_name": "Render Admin",
            },
        )
        assert create_res.status_code == 201
        created = create_res.json()
        assert "access_token" in created
        assert created["user"]["email"] == "render.admin@veriqra.ai"
        assert created["user"]["role"] == "admin"
        assert created["user"]["is_active"] is True

        status_after = endpoint_client.get("/api/v1/auth/bootstrap-status")
        assert status_after.status_code == 200
        assert status_after.json() == {"needs_admin_setup": False}
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


