import uuid
from datetime import datetime, timedelta, timezone

from app.core.config import Settings, settings
from app.core.security import login_rate_limiter


def _login(client, email: str = "sujan@veriqra.ai", password: str = "Password123!") -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_logout_revokes_jwt_jti(client):
    """Logging out revokes the token's jti so subsequent calls with that JWT are rejected."""
    token = _login(client, email="creator@veriqra.ai")
    headers = {"Authorization": f"Bearer {token}"}

    me_ok = client.get("/api/v1/auth/me", headers=headers)
    assert me_ok.status_code == 200

    logout_res = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_res.status_code == 200

    me_revoked = client.get("/api/v1/auth/me", headers=headers)
    assert me_revoked.status_code == 401


def test_failed_login_rate_limiting_returns_429(client):
    """Repeated failed login attempts trigger sliding-window 429 RATE_LIMIT_EXCEEDED."""
    original_max = settings.LOGIN_RATE_LIMIT_MAX_ATTEMPTS
    target_email = f"ratelimit_{uuid.uuid4().hex[:8]}@veriqra.ai"
    login_rate_limiter.reset()
    settings.LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 3
    try:
        for _ in range(3):
            res = client.post(
                "/api/v1/auth/login",
                json={"email": target_email, "password": "WrongPassword!"},
            )
            assert res.status_code == 401

        blocked = client.post(
            "/api/v1/auth/login",
            json={"email": target_email, "password": "WrongPassword!"},
        )
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    finally:
        settings.LOGIN_RATE_LIMIT_MAX_ATTEMPTS = original_max
        login_rate_limiter.reset()


def test_production_config_disables_demo_seeding():
    """Production configuration forces SEED_DEMO_DATA=False regardless of input."""
    prod_cfg = Settings(
        ENVIRONMENT="production",
        DEBUG=False,
        SECRET_KEY="A" * 64,
        SEED_DEMO_DATA=True,
    )
    assert prod_cfg.SEED_DEMO_DATA is False


def test_claimguard_classifications_manual_repair_revision_and_public_passport(client):
    """End-to-end hardening check: ClaimClassification, manual edit, manual revision, and public passport tamper verify."""
    admin_token = _login(client, email="sujan@veriqra.ai")
    reviewer_token = _login(client, email="reviewer@veriqra.ai")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    reviewer_headers = {"Authorization": f"Bearer {reviewer_token}"}

    # 1. Create isolated workspace
    ws_res = client.post(
        "/api/v1/workspaces",
        headers=admin_headers,
        json={
            "name": f"BioCheck Workspace {uuid.uuid4().hex[:6]}",
            "industry": "Biotech",
            "description": "Hardening verification suite workspace",
        },
    )
    assert ws_res.status_code == 201, ws_res.text
    ws_id = ws_res.json()["id"]

    # Assign reviewer@veriqra.ai to workspace
    assign_res = client.post(
        f"/api/v1/workspaces/{ws_id}/members",
        headers=admin_headers,
        json={"email": "reviewer@veriqra.ai", "role": "reviewer"},
    )
    assert assign_res.status_code in (200, 201), assign_res.text

    # 2. Add active verified fact, expired fact, and prohibited term
    future_exp = (datetime.now(timezone.utc) + timedelta(days=180)).isoformat()
    past_exp = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()

    fact_active = client.post(
        f"/api/v1/workspaces/{ws_id}/facts",
        headers=admin_headers,
        json={
            "title": "Lipid Study",
            "statement": "Clinically shown to reduce LDL cholesterol by 18%.",
            "source_name": "Journal of Clinical Lipids",
            "source_url_or_ref": "JCL-2026-01",
            "status": "verified",
            "expiration_date": future_exp,
            "responsible_owner": "Dr. Rao",
            "version": "1.0",
        },
    )
    assert fact_active.status_code == 201, fact_active.text

    fact_expired = client.post(
        f"/api/v1/workspaces/{ws_id}/facts",
        headers=admin_headers,
        json={
            "title": "Legacy Trial",
            "statement": "Sustained glycemic balance across 12 weeks of trial use.",
            "source_name": "Archive Study 2022",
            "source_url_or_ref": "ARC-2022-04",
            "status": "verified",
            "expiration_date": past_exp,
            "responsible_owner": "QA Team",
            "version": "1.0",
        },
    )
    assert fact_expired.status_code == 201, fact_expired.text

    term_res = client.post(
        f"/api/v1/workspaces/{ws_id}/terms",
        headers=admin_headers,
        json={
            "term": "miracle cure",
            "term_type": "prohibited_word",
            "preferred_alternative": "evidence-supported wellness formulation",
            "severity": "critical",
        },
    )
    assert term_res.status_code == 201, term_res.text

    # 3. Create submission exercising verified claim, expired claim, contradicted numeric claim, unsupported claim, and prohibited term
    draft_text = (
        "Clinically shown to reduce LDL cholesterol by 18%.\n\n"
        "Clinically proven sustained glycemic balance across 12 weeks of trial use.\n\n"
        "Clinically shown to reduce LDL cholesterol by 45%.\n\n"
        "Increases metabolic vitality by 95% overnight as a miracle cure."
    )
    sub_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/text",
        headers=admin_headers,
        json={
            "title": "Q4 Clinical Brief",
            "campaign_name": "Metabolic Launch",
            "channel": "website",
            "raw_text": draft_text,
        },
    )
    assert sub_res.status_code == 201, sub_res.text
    sub_id = sub_res.json()["id"]

    # 4. Run ClaimGuard and validate ClaimClassification + provenance fields
    verify_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/verify",
        headers=admin_headers,
        json={"engine_mode": "deterministic"},
    )
    assert verify_res.status_code == 201, verify_res.text
    run_data = verify_res.json()
    assert run_data["rule_engine_version"] == "1.0.0"
    assert run_data["ai_provider"] == "none"
    assert run_data["verified_claims_count"] >= 1

    classifications = {f["claim_classification"] for f in run_data["findings"]}
    assert "VERIFIED" in classifications
    assert "CONTRADICTED" in classifications
    assert "UNSUPPORTED" in classifications
    assert "REQUIRES_HUMAN_REVIEW" in classifications

    # 5. Generate repairs, manually edit a proposed snippet, and save a clean manual revision
    repairs_res = client.post(
        f"/api/v1/workspaces/{ws_id}/verifications/{run_data['id']}/repairs/generate",
        headers=admin_headers,
    )
    assert repairs_res.status_code == 201, repairs_res.text
    repairs = repairs_res.json()
    assert len(repairs) >= 1

    edited_snippet = "Clinically shown to reduce LDL cholesterol by 18% (JCL-2026-01)."
    patch_res = client.patch(
        f"/api/v1/workspaces/{ws_id}/repairs/{repairs[0]['id']}",
        headers=admin_headers,
        json={"status": "accepted", "proposed_snippet": edited_snippet},
    )
    assert patch_res.status_code == 200, patch_res.text
    assert patch_res.json()["proposed_snippet"] == edited_snippet
    assert patch_res.json()["status"] == "accepted"

    clean_text = "Clinically shown to reduce LDL cholesterol by 18%. Formulated with evidence-supported standards."
    rev_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/revisions",
        headers=admin_headers,
        json={
            "raw_text": clean_text,
            "change_summary": "Replaced unverified claims with cited clinical evidence",
            "reverify": True,
        },
    )
    assert rev_res.status_code == 200, rev_res.text
    rev_data = rev_res.json()
    assert rev_data["new_version_number"] >= 2
    assert rev_data["updated_raw_text"] == clean_text
    assert rev_data["verification_run"] is not None

    # Confirm human review is still required after manual edit (never auto-approved)
    sub_after = client.get(f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}", headers=admin_headers).json()
    assert sub_after["status"] != "approved"

    # 6. Submit to human review, approve as reviewer, issue passport
    submit_rev = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/submit-review",
        headers=admin_headers,
        json={"verification_run_id": rev_data["verification_run"]["id"], "notes": "Ready for human review"},
    )
    assert submit_rev.status_code == 201, submit_rev.text

    decision_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/review",
        headers=reviewer_headers,
        json={
            "decision": "approved",
            "decision_notes": "All claims match current clinical archive.",
            "verification_run_id": rev_data["verification_run"]["id"],
            "issue_passport_on_approve": True,
        },
    )
    assert decision_res.status_code == 200, decision_res.text
    assert decision_res.json()["status"] == "approved"

    passports = client.get(f"/api/v1/workspaces/{ws_id}/passports", headers=admin_headers).json()
    assert len(passports) == 1
    passport_number = passports[0]["passport_number"]
    passport_hash = passports[0]["passport_hash"]

    # 7. Unauthenticated public-safe passport verification + tamper detection
    pub_match = client.post(
        "/api/v1/passports/verify",
        json={"identifier": passport_number, "content_text": clean_text},
    )
    assert pub_match.status_code == 200, pub_match.text
    pub_data = pub_match.json()
    assert pub_data["is_authentic"] is True
    assert pub_data["content_matches_current"] is True
    assert pub_data["supplied_content_matches"] is True
    assert pub_data["status_label"] == "valid"

    # Verify sensitive internal fields are omitted from public response
    for forbidden_key in ("workspace_id", "submission_id", "issued_by_id", "issued_by_name", "signature_hmac"):
        assert forbidden_key not in pub_data

    # Lookup by hash with tampered text detects mismatch cleanly
    pub_tampered = client.post(
        "/api/v1/passports/verify",
        json={"identifier": passport_hash, "content_text": clean_text + " Tampered cure claim!"},
    )
    assert pub_tampered.status_code == 200, pub_tampered.text
    assert pub_tampered.json()["is_authentic"] is True
    assert pub_tampered.json()["supplied_content_matches"] is False

    pub_missing = client.post(
        "/api/v1/passports/verify",
        json={"identifier": "VQ-DOES-NOT-EXIST"},
    )
    assert pub_missing.status_code == 404
