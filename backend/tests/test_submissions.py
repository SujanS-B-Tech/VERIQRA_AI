import io
import os
import uuid
import pytest
from app.models.submission import SubmissionStatus, SubmissionType, ContentChannel


def get_auth_token(client, email="sujan@veriqra.ai", password="Password123!"):
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return res.json()["access_token"]


def get_acuhealth_workspace_id(client, token):
    res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {token}"})
    for ws in res.json():
        if ws["slug"] == "acuhealth-biopharma":
            return ws["id"]
    return res.json()[0]["id"]


def test_seed_submissions_exist(client):
    """Verifies that default seeded submissions exist in AcuHealth Biopharma."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    res = client.get(
        f"/api/v1/workspaces/{ws_id}/submissions",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["total"] >= 2
    assert len(data["items"]) >= 2

    # Find the seeded ACU-402 submission
    seeded = next((item for item in data["items"] if "ACU-402" in item["title"]), None)
    assert seeded is not None
    assert seeded["workspace_id"] == ws_id
    assert seeded["status"] == "completed"
    assert seeded["sha256_hash"] is not None
    assert seeded["word_count"] > 0
    assert seeded["segments_count"] > 0


def test_direct_text_submission(client):
    """Verifies direct text input ingestion, sentence segmentation, and SHA-256 fingerprinting."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    text_body = (
        "ACU-402 Phase 3 Topline Clinical Summary\n\n"
        "In our double-blind cohort of 640 patients, ACU-402 achieved an 88% overall response rate.\n\n"
        "Disclaimer: These investigational statements have not been evaluated by the FDA."
    )

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/text",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "title": "Oncology Direct Submission",
            "campaign_name": "Phase 3 Press Release",
            "channel": "press_release",
            "raw_text": text_body,
        },
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["title"] == "Oncology Direct Submission"
    assert sub["channel"] == "press_release"
    assert sub["submission_type"] == "direct_text"
    assert sub["status"] == "completed"
    assert sub["word_count"] > 20
    assert len(sub["sha256_hash"]) == 64
    assert len(sub["segments"]) == 3

    # Check structural classification
    seg_types = [s["segment_type"] for s in sub["segments"]]
    assert "heading" in seg_types
    assert "paragraph" in seg_types
    assert "disclaimer" in seg_types


def test_txt_file_upload_and_extraction(client):
    """Verifies uploading and extracting a plain text document."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    content = b"Clinical Product Monograph\n\nACU-402 is an experimental biologic therapy.\n\nResults may vary."
    file_tuple = ("monograph.txt", io.BytesIO(content), "text/plain")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={
            "title": "Clinical Monograph TXT",
            "channel": "print_collateral",
            "campaign_name": "Product Launch",
        },
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["title"] == "Clinical Monograph TXT"
    assert sub["submission_type"] == "txt"
    assert sub["status"] == "completed"
    assert "ACU-402 is an experimental biologic therapy." in sub["raw_text"]
    assert len(sub["segments"]) >= 2


def test_pdf_upload_and_page_extraction(client):
    """Verifies creating a synthetic multi-page PDF, uploading, and preserving page numbers."""
    import pymupdf

    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    # Generate a 2-page PDF in memory
    pdf_doc = pymupdf.open()
    page1 = pdf_doc.new_page()
    page1.insert_text((50, 72), "AcuHealth Trial Protocol Document - Page 1\nPrimary endpoint: 88% overall response rate.")
    page2 = pdf_doc.new_page()
    page2.insert_text((50, 72), "Safety Information and Dosage - Page 2\nAdminister 100mg bi-weekly under supervision.")
    pdf_bytes = pdf_doc.tobytes()

    file_tuple = ("trial_protocol.pdf", io.BytesIO(pdf_bytes), "application/pdf")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={"title": "Multi-page Protocol PDF", "channel": "internal_document"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["submission_type"] == "pdf"
    assert sub["status"] == "completed"
    assert sub["page_count"] == 2
    assert "Primary endpoint: 88% overall response rate" in sub["raw_text"]
    assert "Safety Information and Dosage" in sub["raw_text"]

    # Verify page numbers on segments
    pages = {s["page_number"] for s in sub["segments"] if s["page_number"] is not None}
    assert 1 in pages
    assert 2 in pages


def test_docx_upload_and_structural_extraction(client):
    """Verifies creating a synthetic Word .docx document with headings and tables and parsing."""
    import docx

    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    # Create docx in memory
    doc = docx.Document()
    doc.add_heading("Regulatory Submission Overview", level=1)
    doc.add_paragraph("Targeted biologic oncology therapy with proven clinical profile.")
    table = doc.add_table(rows=2, cols=2)
    table.cell(0, 0).text = "Cohort"
    table.cell(0, 1).text = "Response Rate"
    table.cell(1, 0).text = "Dose A (100mg)"
    table.cell(1, 1).text = "88% Confirmed"

    docx_stream = io.BytesIO()
    doc.save(docx_stream)
    docx_bytes = docx_stream.getvalue()

    file_tuple = ("regulatory_brief.docx", io.BytesIO(docx_bytes), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={"title": "Regulatory Brief DOCX", "channel": "advertising"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["submission_type"] == "docx"
    assert sub["status"] == "completed"
    assert "Regulatory Submission Overview" in sub["raw_text"]
    assert "88% Confirmed" in sub["raw_text"]

    seg_types = [s["segment_type"] for s in sub["segments"]]
    assert "heading" in seg_types
    assert "table_row" in seg_types


def test_image_upload_and_visual_metadata(client):
    """Verifies uploading an image asset and capturing visual dimensions and metadata."""
    from PIL import Image

    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    # Generate test image in memory
    img = Image.new("RGB", (800, 600), color=(24, 59, 43))
    img_stream = io.BytesIO()
    img.save(img_stream, format="PNG")
    img_bytes = img_stream.getvalue()

    file_tuple = ("social_banner.png", io.BytesIO(img_bytes), "image/png")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={"title": "Launch Banner Visual", "channel": "social_media"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["submission_type"] == "image"
    assert sub["status"] == "completed"
    assert sub["extraction_metadata"]["width"] == 800
    assert sub["extraction_metadata"]["height"] == 600
    assert sub["extraction_metadata"]["format"] == "PNG"


def test_unsupported_file_rejection(client):
    """Verifies that unapproved file extensions are rejected with 400 Bad Request."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    file_tuple = ("malicious.exe", io.BytesIO(b"MZ\x90\x00"), "application/x-msdownload")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
    )
    assert res.status_code == 400
    err_body = res.json()
    err_msg = err_body.get("error", {}).get("message", "") or err_body.get("detail", "")
    assert "Unsupported file format" in err_msg


def test_empty_file_handling(client):
    """Verifies that an empty file is processed with status 'failed' and clear error message."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    file_tuple = ("empty_doc.txt", io.BytesIO(b""), "text/plain")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={"title": "Empty Text File"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["status"] == "failed"
    assert sub["has_error"] is True
    assert "empty" in sub["extraction_error"].lower()


def test_corrupted_file_and_retry(client):
    """Verifies that corrupted documents are handled gracefully and can be retried."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    corrupted_bytes = b"%PDF-1.4\nCorrupted binary content that will fail parsing\x00\xFF"
    file_tuple = ("corrupted.pdf", io.BytesIO(corrupted_bytes), "application/pdf")

    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": file_tuple},
        data={"title": "Corrupted PDF Test"},
    )
    assert res.status_code == 201
    sub = res.json()
    assert sub["status"] == "failed"
    assert sub["has_error"] is True
    sub_id = sub["id"]

    # Test retry endpoint
    retry_res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}/retry",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert retry_res.status_code == 200
    assert retry_res.json()["status"] == "failed"


def test_workspace_isolation_and_download(client):
    """
    Verifies cross-workspace isolation:
    A user cannot access, inspect, or download submissions belonging to another workspace.
    """
    # 1. Register a separate creator user assigned only to EcoSphere Consumer Goods
    unique_email = f"ecosphere_creator_{uuid.uuid4().hex[:6]}@veriqra.ai"
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "password": "Password123!",
            "full_name": "Eco Creator",
        },
    )
    assert reg_res.status_code == 201
    eco_token = reg_res.json()["access_token"]

    # 2. Find EcoSphere workspace and AcuHealth workspace
    admin_token = get_auth_token(client)
    ws_res = client.get("/api/v1/workspaces", headers={"Authorization": f"Bearer {admin_token}"})
    workspaces = ws_res.json()
    acu_id = next(w["id"] for w in workspaces if w["slug"] == "acuhealth-biopharma")
    eco_id = next(w["id"] for w in workspaces if "ecosphere" in w["slug"])

    # Assign user to EcoSphere only
    assign_res = client.post(
        f"/api/v1/workspaces/{eco_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"email": unique_email, "role": "content_creator"},
    )
    assert assign_res.status_code == 200

    # 3. EcoSphere user attempts to list AcuHealth submissions -> 403 Forbidden
    forbidden_list = client.get(
        f"/api/v1/workspaces/{acu_id}/submissions",
        headers={"Authorization": f"Bearer {eco_token}"},
    )
    assert forbidden_list.status_code == 403

    # 4. Get an AcuHealth submission ID as admin
    acu_subs = client.get(
        f"/api/v1/workspaces/{acu_id}/submissions",
        headers={"Authorization": f"Bearer {admin_token}"},
    ).json()["items"]
    acu_sub_id = acu_subs[0]["id"]

    # EcoSphere user attempts to inspect AcuHealth submission -> 403 Forbidden
    forbidden_detail = client.get(
        f"/api/v1/workspaces/{acu_id}/submissions/{acu_sub_id}",
        headers={"Authorization": f"Bearer {eco_token}"},
    )
    assert forbidden_detail.status_code == 403

    # EcoSphere user attempts to download AcuHealth file -> 403 Forbidden
    forbidden_dl = client.get(
        f"/api/v1/workspaces/{acu_id}/submissions/{acu_sub_id}/download",
        headers={"Authorization": f"Bearer {eco_token}"},
    )
    assert forbidden_dl.status_code == 403


def test_submission_deletion(client):
    """Verifies that an authorized user can delete a submission and cleans up."""
    token = get_auth_token(client)
    ws_id = get_acuhealth_workspace_id(client, token)

    # Create temporary submission
    res = client.post(
        f"/api/v1/workspaces/{ws_id}/submissions/text",
        headers={"Authorization": f"Bearer {token}"},
        json={"title": "To be deleted", "raw_text": "Temporary submission."},
    )
    assert res.status_code == 201
    sub_id = res.json()["id"]

    # Delete
    del_res = client.delete(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert del_res.status_code == 200

    # Ensure it no longer exists
    get_res = client.get(
        f"/api/v1/workspaces/{ws_id}/submissions/{sub_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert get_res.status_code == 404
