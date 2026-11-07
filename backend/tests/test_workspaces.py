import uuid
from datetime import datetime, timedelta, timezone
import pytest


def get_auth_token(client, email="sujan@veriqra.ai", password="Password123!"):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return res.json()["access_token"]


def test_seed_workspaces_exist(client):
    """Verifies that default seeded workspaces exist and are accessible."""
    token = get_auth_token(client)
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    workspaces = res.json()
    assert len(workspaces) >= 2
    slugs = [ws["slug"] for ws in workspaces]
    assert "acuhealth-biopharma" in slugs


def test_create_and_update_workspace(client):
    """Verifies creating and editing a brand workspace."""
    token = get_auth_token(client)
    unique_name = f"Quantum FinTech {uuid.uuid4().hex[:6]}"
    
    # 1. Create workspace
    create_res = client.post(
        "/api/v1/workspaces",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": unique_name,
            "description": "Algorithmic compliance for institutional liquidity.",
            "industry": "Finance",
            "website": "https://quantum.example.com",
        },
    )
    assert create_res.status_code == 201
    data = create_res.json()
    assert data["name"] == unique_name
    assert "quantum-fintech" in data["slug"]
    ws_id = data["id"]

    # 2. Update workspace
    update_res = client.patch(
        f"/api/v1/workspaces/{ws_id}",
        headers={"Authorization": f"Bearer {token}"},
        json={"description": "Updated algorithmic institutional compliance platform."},
    )
    assert update_res.status_code == 200
    assert update_res.json()["description"] == "Updated algorithmic institutional compliance platform."

    # 3. Archive workspace
    archive_res = client.patch(
        f"/api/v1/workspaces/{ws_id}/archive",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert archive_res.status_code == 200
    assert archive_res.json()["is_active"] is False


def test_guideline_creation_and_rules(client):
    """Verifies creating brand guidelines and individual rules."""
    token = get_auth_token(client)
    
    # Get seeded workspace
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    ws_id = res.json()[0]["id"]

    # 1. Create guideline
    guide_res = client.post(
        f"/api/v1/workspaces/{ws_id}/guidelines",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Social Campaign Tone Guidelines",
            "version": "1.0",
        },
    )
    assert guide_res.status_code == 201
    guide_id = guide_res.json()["id"]

    # 2. Add rule
    rule_res = client.post(
        f"/api/v1/workspaces/{ws_id}/guidelines/{guide_id}/rules",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "category": "tone",
            "rule_type": "mandatory",
            "severity": "high",
            "title": "Empathetic Tone",
            "instruction": "Speak with empathy when describing patient recovery journeys.",
            "examples_positive": "Our patient support program is with you every step.",
        },
    )
    assert rule_res.status_code == 201
    assert rule_res.json()["category"] == "tone"


def test_approved_facts_and_expiration_filtering(client):
    """Verifies fact creation, statuses, and strict verification filtering for ClaimGuard."""
    token = get_auth_token(client)
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    ws_id = res.json()[0]["id"]

    # 1. Create an active verified fact
    active_fact_res = client.post(
        f"/api/v1/workspaces/{ws_id}/facts",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "title": "Certified Clinical Response Rate",
            "statement": "91.2% sustained biomarker stability at 12 months.",
            "source_name": "Lancet BioMed 2026",
            "source_url_or_ref": "https://doi.org/10.1016/S0140-6736",
            "status": "verified",
            "responsible_owner": "Clinical Team",
        },
    )
    assert active_fact_res.status_code == 201
    assert active_fact_res.json()["status"] == "verified"
    assert active_fact_res.json()["is_valid"] is True

    # 2. Create an expired fact
    past_date = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    expired_fact_res = client.post(
        f"/api/v1/workspaces/{ws_id}/facts",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "title": "Expired Pilot Study",
            "statement": "Early 2020 pilot cohort data showed promising safety.",
            "source_name": "Pilot Lab Notes",
            "source_url_or_ref": "REF-OLD-PILOT",
            "status": "expired",
            "expiration_date": past_date,
            "responsible_owner": "Archived Researcher",
        },
    )
    assert expired_fact_res.status_code == 201
    assert expired_fact_res.json()["is_valid"] is False

    # 3. Query all facts vs only_verified
    all_facts_res = client.get(
        f"/api/v1/workspaces/{ws_id}/facts",
        headers={"Authorization": f"Bearer {token}"},
    )
    verified_only_res = client.get(
        f"/api/v1/workspaces/{ws_id}/facts?only_verified=true",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert len(all_facts_res.json()) > len(verified_only_res.json())
    for f in verified_only_res.json():
        assert f["status"] == "verified"
        assert f["is_valid"] is True


def test_terminology_management(client):
    """Verifies terminology rule creation, update, and deletion."""
    token = get_auth_token(client)
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    ws_id = res.json()[0]["id"]

    # 1. Create prohibited word
    term_res = client.post(
        f"/api/v1/workspaces/{ws_id}/terms",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "term": "silver bullet",
            "term_type": "prohibited_word",
            "preferred_alternative": "targeted therapeutic solution",
            "severity": "critical",
        },
    )
    assert term_res.status_code == 201
    term_id = term_res.json()["id"]

    # 2. Update terminology rule
    update_res = client.patch(
        f"/api/v1/workspaces/{ws_id}/terms/{term_id}",
        headers={"Authorization": f"Bearer {token}"},
        json={"context_notes": "Added strict prohibition per FDA review committee."},
    )
    assert update_res.status_code == 200
    assert update_res.json()["context_notes"] == "Added strict prohibition per FDA review committee."

    # 3. Delete terminology rule
    del_res = client.delete(
        f"/api/v1/workspaces/{ws_id}/terms/{term_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert del_res.status_code == 204


def test_disclaimer_management(client):
    """Verifies creating and editing disclaimers."""
    token = get_auth_token(client)
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    ws_id = res.json()[0]["id"]

    disc_res = client.post(
        f"/api/v1/workspaces/{ws_id}/disclaimers",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "title": "Email Footer Legal Disclaimer",
            "disclaimer_type": "legal_notice",
            "statement": "This transmission contains confidential patient and proprietary clinical information.",
            "target_channels": ["email", "newsletter"],
            "version": "1.0",
        },
    )
    assert disc_res.status_code == 201
    assert disc_res.json()["disclaimer_type"] == "legal_notice"


def test_asset_management_and_validation(client):
    """Verifies brand asset registration, metadata, and validation."""
    token = get_auth_token(client)
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    ws_id = res.json()[0]["id"]

    asset_res = client.post(
        f"/api/v1/workspaces/{ws_id}/assets",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Campaign Visual Asset Reference",
            "asset_type": "brand_image",
            "file_url": "https://assets.veriqra.ai/hero.png",
            "file_name": "hero.png",
            "file_size_bytes": 1048576,
            "mime_type": "image/png",
            "meta_data": {"aspect_ratio": "16:9", "min_resolution": "1920x1080"},
        },
    )
    assert asset_res.status_code == 201
    assert asset_res.json()["asset_type"] == "brand_image"


def test_cross_workspace_access_enforcement(client):
    """Verifies that users cannot access workspaces to which they are not assigned."""
    # 1. Register a new Content Creator
    unique_email = f"external_creator_{uuid.uuid4().hex[:6]}@veriqra.ai"
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "password": "Password123!",
            "full_name": "External Unassigned Creator",
            "role": "content_creator",
        },
    )
    creator_token = reg_res.json()["access_token"]
    creator_headers = {"Authorization": f"Bearer {creator_token}"}

    # 2. Creator lists accessible workspaces -> should be 0 because unassigned
    ws_list_res = client.get("/api/v1/workspaces", headers=creator_headers)
    assert ws_list_res.status_code == 200
    assert len(ws_list_res.json()) == 0

    # 3. Creator attempts to directly inspect AcuHealth Biopharma by ID
    admin_token = get_auth_token(client)
    all_ws = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {admin_token}"}).json()
    target_ws_id = all_ws[0]["id"]

    forbidden_res = client.get(f"/api/v1/workspaces/{target_ws_id}", headers=creator_headers)
    assert forbidden_res.status_code == 403
    assert forbidden_res.json()["error"]["code"] == "FORBIDDEN"

