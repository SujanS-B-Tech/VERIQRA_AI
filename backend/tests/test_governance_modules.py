import io
import uuid
from PIL import Image, ImageDraw


def _login(client, email="sujan@veriqra.ai", password="Password123!"):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return res.json()


def _get_acuhealth_id(client, headers):
    res = client.get("/api/v1/workspaces", headers=headers)
    assert res.status_code == 200
    for ws in res.json():
        if ws["slug"] == "acuhealth-biopharma":
            return ws["id"]
    return res.json()[0]["id"]


def test_all_eleven_modules_active_in_health(client):
    """Verify /api/v1/health reports all 11 modules active."""
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    modules = res.json()["modules"]
    assert len(modules) == 11
    for key, val in modules.items():
        assert val == "active", f"Expected {key} active, got {val}"


def test_full_governance_pipeline_modules_5_to_10(client):
    """
    End-to-end verification of Modules 5 through 10:
    ClaimGuard -> Smart Brand Repair -> Human Review -> Audit & Versions ->
    SHA-256 Approval Passport -> Brand Intelligence.
    """
    admin_headers = {"Authorization": f"Bearer {_login(client, 'sujan@veriqra.ai')['access_token']}"}
    creator_headers = {"Authorization": f"Bearer {_login(client, 'creator@veriqra.ai')['access_token']}"}
    reviewer_headers = {"Authorization": f"Bearer {_login(client, 'reviewer@veriqra.ai')['access_token']}"}
    ws_id = _get_acuhealth_id(client, admin_headers)

    # 1. Creator submits copy containing known brand violations
    campaign_name = f"E2E-Launch-{uuid.uuid4().hex[:6]}"
    sub_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/text",
        headers=creator_headers,
        json={
            "title": "AcuBio Launch Press Draft",
            "campaign_name": campaign_name,
            "channel": "website",
            "raw_text": (
                "AcuBio Phase III Oncology Update\n\n"
                "AcuBio is an FDA-approved miracle cure achieving an 88% overall objective response rate in Phase III clinical trials."
            ),
        },
    )
    assert sub_res.status_code == 201
    sub_id = sub_res.json()["id"]

    # 2. Module 5: Run ClaimGuard AI verification
    verify_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/verify",
        headers=creator_headers,
        json={"engine_mode": "deterministic"},
    )
    assert verify_res.status_code == 201
    run = verify_res.json()
    assert run["compliance_score"] < 80.0
    assert run["total_findings"] >= 4
    categories = {f["category"] for f in run["findings"]}
    assert "terminology" in categories
    assert "disclaimer" in categories
    assert "fact_claim" in categories

    # 3. Module 6: Generate Smart Brand Repairs, accept them, and apply
    gen_res = client.post(
        f"/api/v1/workspaces/{ws_id}/verifications/{run['id']}/repairs/generate",
        headers=creator_headers,
    )
    assert gen_res.status_code == 201
    repairs = gen_res.json()
    assert len(repairs) >= 3

    for rep in repairs:
        patch_res = client.patch(
            f"/api/v1/workspaces/{ws_id}/repairs/{rep['id']}",
            headers=creator_headers,
            json={"status": "accepted"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "accepted"

    apply_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/repairs/apply",
        headers=creator_headers,
        json={"reverify": True},
    )
    assert apply_res.status_code == 200
    applied = apply_res.json()
    assert applied["applied_count"] >= 3
    assert applied["new_version_number"] == 2
    assert "targeted biologic therapy" in applied["updated_raw_text"]
    assert "FDA-cleared" in applied["updated_raw_text"]
    assert applied["verification_run"]["compliance_score"] > run["compliance_score"]

    # 4. Module 7: Submit for Human Review & enforce RBAC on decision
    queue_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/submit-review",
        headers=creator_headers,
        json={"verification_run_id": applied["verification_run"]["id"], "notes": "Repairs applied; ready for review."},
    )
    assert queue_res.status_code == 201
    assert queue_res.json()["status"] == "pending_review"

    # Content Creator CANNOT approve their own submission
    forbidden_approve = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/review",
        headers=creator_headers,
        json={"decision": "approved", "decision_notes": "Self-approval attempt"},
    )
    assert forbidden_approve.status_code == 403

    # Reviewer CAN approve and auto-issue Approval Passport
    approve_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/review",
        headers=reviewer_headers,
        json={
            "decision": "approved",
            "decision_notes": "Evidence citations and mandatory disclaimers verified.",
            "issue_passport_on_approve": True,
        },
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "approved"

    # 5. Module 8: Version History, Diff, and Hash-Chained Audit Ledger
    vers_res = client.get(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/versions",
        headers=reviewer_headers,
    )
    assert vers_res.status_code == 200
    versions = vers_res.json()
    assert len(versions) == 2

    diff_res = client.get(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/versions/diff?from_version=1&to_version=2",
        headers=reviewer_headers,
    )
    assert diff_res.status_code == 200
    assert len(diff_res.json()["unified_diff"]) > 0

    chain_res = client.get(
        f"/api/v1/workspaces/{ws_id}/audit-logs/verify-chain",
        headers=reviewer_headers,
    )
    assert chain_res.status_code == 200
    assert chain_res.json()["is_valid"] is True
    assert chain_res.json()["total_entries"] >= 4

    # 6. Module 9: SHA-256 Approval Passport verification & revocation
    passports_res = client.get(
        f"/api/v1/workspaces/{ws_id}/passports",
        headers=reviewer_headers,
    )
    assert passports_res.status_code == 200
    matching_passport = next(p for p in passports_res.json() if p["submission_id"] == sub_id)
    assert len(matching_passport["passport_hash"]) == 64
    assert len(matching_passport["signature_hmac"]) == 64

    verify_p_res = client.get(
        f"/api/v1/workspaces/{ws_id}/passports/{matching_passport['id']}/verify",
        headers=reviewer_headers,
    )
    assert verify_p_res.status_code == 200
    assert verify_p_res.json()["is_authentic"] is True
    assert verify_p_res.json()["content_matches_current"] is True
    assert verify_p_res.json()["status_label"] == "valid"

    # Public passport hash lookup
    pub_verify = client.get(f"/api/v1/passports/verify/{matching_passport['passport_hash']}")
    assert pub_verify.status_code == 200
    assert pub_verify.json()["status_label"] == "valid"

    # Revoke passport
    rev_res = client.post(
        f"/api/v1/workspaces/{ws_id}/passports/{matching_passport['id']}/revoke",
        headers=reviewer_headers,
        json={"reason": "Superseded by updated Phase III safety label"},
    )
    assert rev_res.status_code == 200
    assert rev_res.json()["is_revoked"] is True

    revoked_check = client.get(f"/api/v1/passports/verify/{matching_passport['passport_hash']}")
    assert revoked_check.json()["status_label"] == "revoked"

    # 7. Module 10: Brand Intelligence Dashboard
    intel_res = client.get(
        f"/api/v1/workspaces/{ws_id}/intelligence",
        headers=reviewer_headers,
    )
    assert intel_res.status_code == 200
    intel = intel_res.json()
    assert intel["verified_submissions"] >= 1
    assert intel["approved_submissions"] >= 1
    assert intel["total_repairs_applied"] >= 3
    assert intel["fact_vault_health"]["valid"] >= 1


def test_module_11_visual_and_campaign_governance(client):
    """Verify visual palette, resolution, contrast inspection and campaign governance summary."""
    admin_headers = {"Authorization": f"Bearer {_login(client, 'sujan@veriqra.ai')['access_token']}"}
    ws_id = _get_acuhealth_id(client, admin_headers)

    # Generate an 800x600 brand-aligned creative (Forest Green #183B2B + Warm Ivory #FDFBF7 + Copper #C87D55)
    img = Image.new("RGB", (800, 600), color=(24, 59, 43))
    draw = ImageDraw.Draw(img)
    draw.rectangle([50, 50, 750, 200], fill=(253, 251, 247))
    draw.rectangle([50, 240, 400, 320], fill=(200, 125, 85))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    campaign_name = f"Visual-Campaign-{uuid.uuid4().hex[:6]}"
    up_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers=admin_headers,
        files={"file": ("brand_hero.png", buf, "image/png")},
        data={"title": "Brand Hero Creative", "channel": "social_media", "campaign_name": campaign_name},
    )
    assert up_res.status_code == 201
    sub_id = up_res.json()["id"]

    vis_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/visual-check",
        headers=admin_headers,
    )
    assert vis_res.status_code == 201
    vis = vis_res.json()
    assert vis["image_width"] == 800
    assert vis["image_height"] == 600
    assert vis["resolution_passed"] is True
    assert vis["color_compliance_score"] > 50.0
    assert vis["contrast_ratio"] > 3.0
    assert vis["status"] == "passed"

    camp_res = client.get(f"/api/v1/workspaces/{ws_id}/campaigns", headers=admin_headers)
    assert camp_res.status_code == 200
    matched = next((c for c in camp_res.json() if c["campaign_name"] == campaign_name), None)
    assert matched is not None
    assert matched["visual_checks_count"] == 1
    assert "social_media" in matched["channels"]
