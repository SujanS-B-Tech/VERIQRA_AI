import io
import uuid
from datetime import datetime, timedelta, timezone
import pytest
from app.core.config import Settings
from app.models.workspace import ApprovedFact, FactStatus


def _login(client, email="sujan@veriqra.ai", password="Password123!"):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()


def test_security_headers_and_auth_cache_control(client):
    """Verify HTTP security headers and no-store cache control on auth endpoints."""
    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    assert health_res.headers.get("x-content-type-options") == "nosniff"
    assert health_res.headers.get("x-frame-options") == "DENY"
    assert health_res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "x-process-time-ms" in health_res.headers

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "sujan@veriqra.ai", "password": "Password123!"},
    )
    assert login_res.status_code == 200
    assert login_res.headers.get("cache-control") == "no-store"


def test_uploads_directory_not_publicly_served(client):
    """Verify raw /uploads static directory is never exposed without auth."""
    res = client.get("/uploads/submissions")
    assert res.status_code == 404


def test_cross_workspace_child_resource_idor_blocked(client):
    """
    Verify a Brand Manager of Workspace A cannot mutate or delete
    Workspace B's facts, terms, disclaimers, guidelines, or assets
    by substituting Workspace A's ID in the request URL.
    """
    admin_auth = _login(client, "sujan@veriqra.ai")
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}

    # Create Workspace A and Workspace B
    ws_a = client.post(
        "/api/v1/workspaces",
        headers=admin_headers,
        json={"name": f"Workspace Alpha {uuid.uuid4().hex[:6]}", "industry": "Tech"},
    ).json()
    ws_b = client.post(
        "/api/v1/workspaces",
        headers=admin_headers,
        json={"name": f"Workspace Beta {uuid.uuid4().hex[:6]}", "industry": "Finance"},
    ).json()

    # Create a separate user and make them Brand Manager ONLY of Workspace A
    mgr_email = f"mgr_alpha_{uuid.uuid4().hex[:6]}@veriqra.ai"
    mgr_res = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": mgr_email,
            "password": "Password123!",
            "full_name": "Alpha Manager",
            "role": "brand_manager",
        },
    )
    assert mgr_res.status_code == 201
    mgr_id = mgr_res.json()["id"]

    assign_res = client.post(
        f"/api/v1/workspaces/{ws_a['id']}/members",
        headers=admin_headers,
        json={"user_id": mgr_id, "role": "brand_manager"},
    )
    assert assign_res.status_code == 200

    # Admin creates child resources inside Workspace B
    b_fact = client.post(
        f"/api/v1/workspaces/{ws_b['id']}/facts",
        headers=admin_headers,
        json={
            "title": "Beta Secret Fact",
            "statement": "Beta proprietary statement verified.",
            "source_name": "Internal Audit",
            "source_url_or_ref": "BETA-001",
            "responsible_owner": "Beta Owner",
        },
    ).json()
    b_term = client.post(
        f"/api/v1/workspaces/{ws_b['id']}/terms",
        headers=admin_headers,
        json={"term": "beta-forbidden", "term_type": "prohibited_word"},
    ).json()
    b_disc = client.post(
        f"/api/v1/workspaces/{ws_b['id']}/disclaimers",
        headers=admin_headers,
        json={
            "title": "Beta Legal Notice",
            "disclaimer_type": "legal_notice",
            "statement": "Confidential Beta legal notice statement.",
        },
    ).json()
    b_guide = client.post(
        f"/api/v1/workspaces/{ws_b['id']}/guidelines",
        headers=admin_headers,
        json={"name": "Beta Guideline", "version": "1.0"},
    ).json()

    # Alpha Manager logs in and attempts cross-workspace IDOR via Workspace A URL
    alpha_auth = _login(client, mgr_email)
    alpha_headers = {"Authorization": f"Bearer {alpha_auth['access_token']}"}

    assert client.patch(
        f"/api/v1/workspaces/{ws_a['id']}/facts/{b_fact['id']}",
        headers=alpha_headers,
        json={"title": "Tampered"},
    ).status_code == 404

    assert client.delete(
        f"/api/v1/workspaces/{ws_a['id']}/facts/{b_fact['id']}",
        headers=alpha_headers,
    ).status_code == 404

    assert client.patch(
        f"/api/v1/workspaces/{ws_a['id']}/terms/{b_term['id']}",
        headers=alpha_headers,
        json={"term": "tampered"},
    ).status_code == 404

    assert client.delete(
        f"/api/v1/workspaces/{ws_a['id']}/terms/{b_term['id']}",
        headers=alpha_headers,
    ).status_code == 404

    assert client.patch(
        f"/api/v1/workspaces/{ws_a['id']}/disclaimers/{b_disc['id']}",
        headers=alpha_headers,
        json={"title": "Tampered"},
    ).status_code == 404

    assert client.delete(
        f"/api/v1/workspaces/{ws_a['id']}/disclaimers/{b_disc['id']}",
        headers=alpha_headers,
    ).status_code == 404

    assert client.post(
        f"/api/v1/workspaces/{ws_a['id']}/guidelines/{b_guide['id']}/rules",
        headers=alpha_headers,
        json={
            "category": "tone",
            "rule_type": "mandatory",
            "title": "Tampered Rule",
            "instruction": "Should never attach to Beta guideline.",
        },
    ).status_code == 404


def test_asset_upload_authenticated_download_and_delete(client):
    """Verify uploaded brand assets require workspace access to download and delete cleanly."""
    admin_auth = _login(client, "sujan@veriqra.ai")
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}

    workspaces = client.get("/api/v1/workspaces", headers=admin_headers).json()
    ws_id = workspaces[0]["id"]

    upload_res = client.post(
        f"/api/v1/workspaces/{ws_id}/assets/upload",
        headers=admin_headers,
        files={"file": ("logo_test.png", io.BytesIO(b"\x89PNG\r\n\x1a\nfake"), "image/png")},
        data={"name": "Authenticated Brand Logo", "asset_type": "logo"},
    )
    assert upload_res.status_code == 201
    asset = upload_res.json()
    download_url = asset["file_url"]
    assert download_url.startswith(f"/api/v1/workspaces/{ws_id}/assets/{asset['id']}/download")

    # Unauthenticated download must be rejected
    assert client.get(download_url).status_code == 401

    # Authenticated member download succeeds with nosniff header
    dl_res = client.get(download_url, headers=admin_headers)
    assert dl_res.status_code == 200
    assert dl_res.headers.get("x-content-type-options") == "nosniff"

    # Delete asset
    assert client.delete(
        f"/api/v1/workspaces/{ws_id}/assets/{asset['id']}",
        headers=admin_headers,
    ).status_code == 204
    assert client.get(download_url, headers=admin_headers).status_code == 404


def test_admin_cannot_self_demote_or_deactivate(client):
    """Verify administrators cannot accidentally demote or deactivate themselves."""
    admin_auth = _login(client, "sujan@veriqra.ai")
    admin_id = admin_auth["user"]["id"]
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}

    demote_res = client.patch(
        f"/api/v1/auth/users/{admin_id}/role",
        headers=admin_headers,
        json={"role": "reviewer"},
    )
    assert demote_res.status_code == 400

    deact_res = client.patch(
        f"/api/v1/auth/users/{admin_id}/status",
        headers=admin_headers,
        json={"is_active": False},
    )
    assert deact_res.status_code == 400


def test_verified_fact_past_expiration_is_invalid_naive_datetime():
    """Verify naive SQLite datetimes do not raise TypeError in is_currently_valid()."""
    fact = ApprovedFact(
        workspace_id="ws-1",
        title="Past Fact",
        statement="Verified in 2022.",
        source_name="Archive",
        source_url_or_ref="REF-1",
        status=FactStatus.VERIFIED,
        expiration_date=datetime(2022, 1, 1, 0, 0, 0),  # Naive datetime as returned by SQLite
        responsible_owner="Owner",
        created_by_id="u-1",
    )
    assert fact.is_currently_valid() is False

    future_fact = ApprovedFact(
        workspace_id="ws-1",
        title="Future Fact",
        statement="Valid through next year.",
        source_name="Archive",
        source_url_or_ref="REF-2",
        status=FactStatus.VERIFIED,
        expiration_date=(datetime.now(timezone.utc) + timedelta(days=365)).replace(tzinfo=None),
        responsible_owner="Owner",
        created_by_id="u-1",
    )
    assert future_fact.is_currently_valid() is True


def test_input_validation_guards(client):
    """Verify whitespace submissions and unsafe URL schemes are rejected."""
    admin_auth = _login(client, "sujan@veriqra.ai")
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}
    workspaces = client.get("/api/v1/workspaces", headers=admin_headers).json()
    ws_id = workspaces[0]["id"]

    # Reject javascript: scheme on workspace website
    bad_ws = client.post(
        "/api/v1/workspaces",
        headers=admin_headers,
        json={
            "name": "Unsafe Website Co",
            "industry": "Tech",
            "website": "javascript:alert(1)",
        },
    )
    assert bad_ws.status_code == 422

    # Reject blank whitespace text submission
    blank_sub = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/text",
        headers=admin_headers,
        json={"title": "Blank Test", "raw_text": "    \n\t  "},
    )
    assert blank_sub.status_code == 422


def test_path_traversal_filename_sanitized(client):
    """Verify filenames containing traversal sequences are sanitized safely."""
    admin_auth = _login(client, "sujan@veriqra.ai")
    admin_headers = {"Authorization": f"Bearer {admin_auth['access_token']}"}
    workspaces = client.get("/api/v1/workspaces", headers=admin_headers).json()
    ws_id = workspaces[0]["id"]

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers=admin_headers,
        files={"file": ("../../etc/malicious_note.txt", io.BytesIO(b"Safe test content"), "text/plain")},
        data={"title": "Traversal Sanitization Check"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert ".." not in sub["original_filename"]
    assert "/" not in sub["original_filename"]
    assert "\\" not in sub["original_filename"]

    # Clean up
    client.delete(f"/api/v1/workspaces/{ws_id}/submissions/{sub['id']}", headers=admin_headers)


def test_production_config_rejects_default_secret():
    """Verify Settings refuses to boot in production with default SECRET_KEY or DEBUG=True."""
    with pytest.raises(ValueError):
        Settings(ENVIRONMENT="production", DEBUG=False)

    with pytest.raises(ValueError):
        Settings(
            ENVIRONMENT="production",
            DEBUG=True,
            SECRET_KEY="a-very-long-production-secret-key-at-least-32-chars",
        )

    prod_ok = Settings(
        ENVIRONMENT="production",
        DEBUG=False,
        SECRET_KEY="a-very-long-production-secret-key-at-least-32-chars",
    )
    assert prod_ok.ENVIRONMENT == "production"
