import os
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import or_

from app.core.config import settings
from app.core.errors import BadRequestError, ForbiddenError, ResourceNotFoundError
from app.core.files import (
    resolve_safe_storage_path,
    safe_delete_file,
    sanitize_filename,
    validate_file_extension,
)
from app.models.user import User, UserRole
from app.models.workspace import WorkspaceMember, WorkspaceRole
from app.models.submission import (
    ContentSubmission,
    ContentSegment,
    SubmissionStatus,
    SubmissionType,
    ContentChannel,
)
from app.schemas.submission import (
    ContentSubmissionCreateTextRequest,
    ContentSubmissionListItemResponse,
    ContentSubmissionDetailResponse,
    ContentSegmentResponse,
)
from app.services import workspace_service
from app.services import document_parser
from app.services import audit_service


def serialize_submission_item(sub: ContentSubmission) -> ContentSubmissionListItemResponse:
    """Transforms a ContentSubmission ORM entity into a list response DTO."""
    submitter_name = None
    if sub.submitted_by:
        submitter_name = sub.submitted_by.full_name or sub.submitted_by.email

    segments_count = len(sub.segments) if sub.segments else 0

    return ContentSubmissionListItemResponse(
        id=sub.id,
        workspace_id=sub.workspace_id,
        title=sub.title,
        campaign_name=sub.campaign_name,
        channel=sub.channel,
        submission_type=sub.submission_type,
        status=sub.status,
        original_filename=sub.original_filename,
        file_size_bytes=sub.file_size_bytes,
        mime_type=sub.mime_type,
        sha256_hash=sub.sha256_hash,
        word_count=sub.word_count,
        char_count=sub.char_count,
        page_count=sub.page_count,
        segments_count=segments_count,
        has_error=bool(sub.extraction_error),
        submitted_by_id=sub.submitted_by_id,
        submitted_by_name=submitter_name,
        created_at=sub.created_at,
        updated_at=sub.updated_at,
        processed_at=sub.processed_at,
    )


def serialize_submission_detail(sub: ContentSubmission) -> ContentSubmissionDetailResponse:
    """Transforms a ContentSubmission ORM entity into a detailed response DTO with segments."""
    base_dto = serialize_submission_item(sub)
    segments_dto = [
        ContentSegmentResponse(
            id=seg.id,
            submission_id=seg.submission_id,
            segment_index=seg.segment_index,
            page_number=seg.page_number,
            segment_type=seg.segment_type,
            segment_text=seg.segment_text,
            word_count=seg.word_count,
            char_count=seg.char_count,
        )
        for seg in (sub.segments or [])
    ]

    return ContentSubmissionDetailResponse(
        **base_dto.model_dump(),
        raw_text=sub.raw_text,
        extraction_error=sub.extraction_error,
        extraction_metadata=sub.extraction_metadata,
        processing_duration_ms=sub.processing_duration_ms,
        segments=segments_dto,
    )


# --- Content Submission Workflows ---

def create_text_submission(
    db: Session,
    workspace_id: str,
    data: ContentSubmissionCreateTextRequest,
    current_user: User,
) -> ContentSubmission:
    """
    Ingests direct text input, calculates cryptographic SHA-256 fingerprint,
    segments content, and stores ready for ClaimGuard verification.
    """
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    parsed = document_parser.parse_direct_text(data.raw_text)
    normalized_text = data.raw_text.strip()
    sha256 = document_parser.compute_sha256(normalized_text.encode("utf-8"))

    sub = ContentSubmission(
        workspace_id=workspace_id,
        submitted_by_id=current_user.id,
        title=data.title.strip(),
        campaign_name=data.campaign_name.strip() if data.campaign_name else None,
        channel=data.channel,
        submission_type=SubmissionType.DIRECT_TEXT,
        status=SubmissionStatus.COMPLETED if parsed.is_successful else SubmissionStatus.FAILED,
        raw_text=parsed.raw_text,
        word_count=parsed.word_count,
        char_count=parsed.char_count,
        page_count=parsed.page_count,
        sha256_hash=sha256,
        extraction_error=parsed.error,
        extraction_metadata=parsed.metadata,
        processed_at=datetime.now(timezone.utc),
        processing_duration_ms=parsed.processing_duration_ms,
    )
    db.add(sub)
    db.flush()

    # Persist segmented blocks
    for seg in parsed.segments:
        db.add(
            ContentSegment(
                submission_id=sub.id,
                segment_index=seg.segment_index,
                page_number=seg.page_number,
                segment_type=seg.segment_type,
                segment_text=seg.segment_text,
                word_count=seg.word_count,
                char_count=seg.char_count,
            )
        )

    audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_created",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Ingested direct text submission '{sub.title}'.",
        details={"channel": sub.channel.value, "word_count": sub.word_count, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    if parsed.is_successful:
        audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_uploaded",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Uploaded file submission '{sub.title}' ({sub.submission_type.value}).",
        details={"filename": sub.original_filename, "status": sub.status.value, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    db.commit()
    db.refresh(sub)
    return sub


def create_file_submission(
    db: Session,
    workspace_id: str,
    file_bytes: bytes,
    original_filename: str,
    mime_type: str,
    title: str,
    channel: ContentChannel,
    campaign_name: Optional[str],
    current_user: User,
) -> ContentSubmission:
    """
    Validates, securely stores, fingerprints, and extracts multi-format documents.
    """
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    # 1. Validate file extension
    ext = validate_file_extension(original_filename, settings.ALLOWED_SUBMISSION_EXTENSIONS)

    # 2. Validate file size
    file_size = len(file_bytes)
    if file_size > settings.MAX_SUBMISSION_FILE_SIZE:
        max_mb = settings.MAX_SUBMISSION_FILE_SIZE // (1024 * 1024)
        raise BadRequestError(f"File size exceeds maximum permitted limit of {max_mb}MB.")

    # 3. Determine SubmissionType
    if ext == ".pdf":
        sub_type = SubmissionType.PDF
    elif ext in [".docx", ".doc"]:
        sub_type = SubmissionType.DOCX
    elif ext in [".txt", ".md", ".csv"]:
        sub_type = SubmissionType.TXT
    elif ext in [".png", ".jpg", ".jpeg", ".webp"]:
        sub_type = SubmissionType.IMAGE
    else:
        sub_type = SubmissionType.DIRECT_TEXT

    # 4. Secure storage directory setup
    workspace_storage_dir = resolve_safe_storage_path(settings.SUBMISSION_UPLOAD_DIR, workspace_id)
    os.makedirs(workspace_storage_dir, exist_ok=True)

    file_uuid = uuid.uuid4().hex
    safe_name = sanitize_filename(original_filename)
    stored_filename = f"{file_uuid}_{safe_name}"
    target_abs_path = resolve_safe_storage_path(workspace_storage_dir, stored_filename)

    # Write file to disk
    with open(target_abs_path, "wb") as f:
        f.write(file_bytes)

    # 5. Compute SHA-256 fingerprint
    sha256 = document_parser.compute_sha256(file_bytes)

    # 6. Extract content
    parsed = document_parser.parse_document(target_abs_path, safe_name, mime_type)

    sub = ContentSubmission(
        workspace_id=workspace_id,
        submitted_by_id=current_user.id,
        title=title.strip() if title else original_filename,
        campaign_name=campaign_name.strip() if campaign_name else None,
        channel=channel,
        submission_type=sub_type,
        status=SubmissionStatus.COMPLETED if parsed.is_successful else SubmissionStatus.FAILED,
        original_filename=safe_name,
        file_path=os.path.relpath(target_abs_path, os.getcwd()).replace("\\", "/"),
        file_size_bytes=file_size,
        mime_type=mime_type or "application/octet-stream",
        sha256_hash=sha256,
        raw_text=parsed.raw_text,
        word_count=parsed.word_count,
        char_count=parsed.char_count,
        page_count=parsed.page_count,
        extraction_error=parsed.error,
        extraction_metadata=parsed.metadata,
        processed_at=datetime.now(timezone.utc),
        processing_duration_ms=parsed.processing_duration_ms,
    )
    db.add(sub)
    db.flush()

    if parsed.segments:
        for seg in parsed.segments:
            db.add(
                ContentSegment(
                    submission_id=sub.id,
                    segment_index=seg.segment_index,
                    page_number=seg.page_number,
                    segment_type=seg.segment_type,
                    segment_text=seg.segment_text,
                    word_count=seg.word_count,
                    char_count=seg.char_count,
                )
            )

    audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_created",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Ingested direct text submission '{sub.title}'.",
        details={"channel": sub.channel.value, "word_count": sub.word_count, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    if parsed.is_successful:
        audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_uploaded",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Uploaded file submission '{sub.title}' ({sub.submission_type.value}).",
        details={"filename": sub.original_filename, "status": sub.status.value, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    db.commit()
    db.refresh(sub)
    return sub


def retry_submission_processing(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> ContentSubmission:
    """
    Retries parsing of an existing submission (e.g. after transient failure or OCR configuration).
    """
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    sub = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not sub:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    if sub.submission_type == SubmissionType.DIRECT_TEXT:
        parsed = document_parser.parse_direct_text(sub.raw_text or "")
    else:
        if not sub.file_path or not os.path.exists(sub.file_path):
            raise BadRequestError("Original stored file could not be located on server for re-extraction.")
        parsed = document_parser.parse_document(
            sub.file_path, sub.original_filename or "document", sub.mime_type or ""
        )

    # Clear old segments
    db.query(ContentSegment).filter(ContentSegment.submission_id == sub.id).delete()

    sub.status = SubmissionStatus.COMPLETED if parsed.is_successful else SubmissionStatus.FAILED
    sub.raw_text = parsed.raw_text
    sub.word_count = parsed.word_count
    sub.char_count = parsed.char_count
    sub.page_count = parsed.page_count
    sub.extraction_error = parsed.error
    sub.extraction_metadata = parsed.metadata
    sub.processed_at = datetime.now(timezone.utc)
    sub.processing_duration_ms = parsed.processing_duration_ms

    if parsed.segments:
        for seg in parsed.segments:
            db.add(
                ContentSegment(
                    submission_id=sub.id,
                    segment_index=seg.segment_index,
                    page_number=seg.page_number,
                    segment_type=seg.segment_type,
                    segment_text=seg.segment_text,
                    word_count=seg.word_count,
                    char_count=seg.char_count,
                )
            )

    audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_created",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Ingested direct text submission '{sub.title}'.",
        details={"channel": sub.channel.value, "word_count": sub.word_count, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    if parsed.is_successful:
        audit_service.ensure_initial_submission_version(db, sub, current_user)
    audit_service.record_audit_event(
        db=db,
        workspace_id=workspace_id,
        actor=current_user,
        action="submission_uploaded",
        entity_type="ContentSubmission",
        entity_id=sub.id,
        summary=f"Uploaded file submission '{sub.title}' ({sub.submission_type.value}).",
        details={"filename": sub.original_filename, "status": sub.status.value, "sha256_hash": sub.sha256_hash},
        commit=False,
    )

    db.commit()
    db.refresh(sub)
    return sub


def get_submissions(
    db: Session,
    workspace_id: str,
    current_user: User,
    query: Optional[str] = None,
    channel: Optional[ContentChannel] = None,
    status: Optional[SubmissionStatus] = None,
    submission_type: Optional[SubmissionType] = None,
    skip: int = 0,
    limit: int = 50,
) -> Tuple[List[ContentSubmission], int]:
    """
    Queries submissions within the authorized workspace with filtering, search and pagination.
    """
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    q = db.query(ContentSubmission).filter(ContentSubmission.workspace_id == workspace_id)

    if channel:
        q = q.filter(ContentSubmission.channel == channel)
    if status:
        q = q.filter(ContentSubmission.status == status)
    if submission_type:
        q = q.filter(ContentSubmission.submission_type == submission_type)
    if query:
        pattern = f"%{query.strip()}%"
        q = q.filter(
            or_(
                ContentSubmission.title.ilike(pattern),
                ContentSubmission.campaign_name.ilike(pattern),
                ContentSubmission.raw_text.ilike(pattern),
                ContentSubmission.original_filename.ilike(pattern),
            )
        )

    total = q.count()
    items = (
        q.options(
            joinedload(ContentSubmission.submitted_by),
            selectinload(ContentSubmission.segments),
        )
        .order_by(ContentSubmission.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total


def get_submission_by_id(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> ContentSubmission:
    """Fetches a single submission ensuring strict workspace boundary isolation."""
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    sub = (
        db.query(ContentSubmission)
        .options(
            joinedload(ContentSubmission.submitted_by),
            selectinload(ContentSubmission.segments),
        )
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not sub:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    return sub


def delete_submission(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> None:
    """
    Deletes a submission and purges its stored binary file from disk.
    Enforces authorization: Admin, workspace Brand Manager, or original Submitter.
    """
    workspace_service.check_user_workspace_access(db, workspace_id, current_user)

    sub = (
        db.query(ContentSubmission)
        .filter(ContentSubmission.id == submission_id, ContentSubmission.workspace_id == workspace_id)
        .first()
    )
    if not sub:
        raise ResourceNotFoundError("ContentSubmission", submission_id)

    # Permission check
    is_admin = current_user.role == UserRole.ADMIN
    is_owner = sub.submitted_by_id == current_user.id
    membership = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == workspace_id, WorkspaceMember.user_id == current_user.id)
        .first()
    )
    is_ws_manager = bool(membership and membership.role == WorkspaceRole.BRAND_MANAGER)

    if not (is_admin or is_ws_manager or is_owner):
        raise ForbiddenError("Only Administrators, workspace Brand Managers, or the original submitter may delete this submission.")

    # Remove file on disk safely if inside uploads directory
    if sub.file_path:
        safe_delete_file(sub.file_path, settings.SUBMISSION_UPLOAD_DIR)

    db.delete(sub)
    db.commit()


def get_submission_file_for_download(
    db: Session,
    workspace_id: str,
    submission_id: str,
    current_user: User,
) -> Tuple[str, str, str]:
    """
    Validates authorization and returns safe file path, original filename, and MIME type.
    """
    sub = get_submission_by_id(db, workspace_id, submission_id, current_user)

    if not sub.file_path or not os.path.exists(sub.file_path):
        raise ResourceNotFoundError("File on server", sub.original_filename or submission_id)

    # Verify path is inside uploads directory using commonpath
    abs_path = os.path.abspath(sub.file_path)
    allowed_root = os.path.abspath(settings.SUBMISSION_UPLOAD_DIR)
    if os.path.commonpath([allowed_root, abs_path]) != allowed_root:
        raise ForbiddenError("Path traversal violation detected.")

    return abs_path, sub.original_filename or "download", sub.mime_type or "application/octet-stream"


# --- Default Seed Data ---

def seed_default_submissions(db: Session, admin_user: User) -> None:
    """
    Seeds comprehensive initial submissions in AcuHealth Biopharma
    so that evaluators immediately see real, verified, segmented content
    ready for future ClaimGuard verification.
    """
    from app.services.workspace_service import get_workspace_by_slug

    ws = get_workspace_by_slug(db, "acuhealth-biopharma")
    if not ws:
        return

    existing = db.query(ContentSubmission).filter(ContentSubmission.workspace_id == ws.id).first()
    if existing:
        return

    # 1. Direct text submission: Press Release with oncology claim & required disclaimer
    press_release_text = """AcuHealth Biopharma Announces Positive Phase 3 Topline Clinical Results for ACU-402 in Metastatic NSCLC

CAMBRIDGE, Mass. -- AcuHealth Biopharma today reported statistically significant topline results from its global pivotal Phase 3 ONCO-TARGET trial evaluating ACU-402 in patients with advanced metastatic non-small cell lung cancer (NSCLC).

In the randomized double-blind trial of 640 patients, ACU-402 monotherapy demonstrated an 88% overall objective response rate (ORR) compared to 42% for standard chemotherapy (p < 0.001). Median progression-free survival (PFS) was extended to 14.8 months versus 6.2 months in the comparator cohort.

"These pivotal results demonstrate clinically meaningful therapeutic outcomes for patients requiring second-line biologic therapy," stated Dr. Sarah Jenkins, Chief Medical Officer. ACU-402 achieved FDA Breakthrough Therapy Designation in March 2025.

Disclaimer: These clinical trial statements have not been evaluated by the FDA for commercial marketing. ACU-402 is an investigational drug and is not approved for general commercial sale. Results may vary across biomarker patient subgroups."""

    parsed_1 = document_parser.parse_direct_text(press_release_text)
    sha_1 = document_parser.compute_sha256(press_release_text.encode("utf-8"))

    sub1 = ContentSubmission(
        workspace_id=ws.id,
        submitted_by_id=admin_user.id,
        title="Q3 Clinical Topline Announcement: ACU-402 Phase 3 Data",
        campaign_name="ACU-402 Regulatory Filing",
        channel=ContentChannel.PRESS_RELEASE,
        submission_type=SubmissionType.DIRECT_TEXT,
        status=SubmissionStatus.COMPLETED,
        raw_text=parsed_1.raw_text,
        word_count=parsed_1.word_count,
        char_count=parsed_1.char_count,
        page_count=1,
        sha256_hash=sha_1,
        extraction_metadata={"source": "direct_composer", "verified_seed": True},
        processed_at=datetime.now(timezone.utc),
        processing_duration_ms=4,
    )
    db.add(sub1)
    db.flush()

    for seg in parsed_1.segments:
        db.add(
            ContentSegment(
                submission_id=sub1.id,
                segment_index=seg.segment_index,
                page_number=seg.page_number,
                segment_type=seg.segment_type,
                segment_text=seg.segment_text,
                word_count=seg.word_count,
                char_count=seg.char_count,
            )
        )

    # 2. Marketing Website Copy Submission
    web_copy_text = """AcuHealth Biopharma: Pioneering Next-Generation Targeted Biologics

Our Science and Therapeutic Modalities:
* Targeted monoclonal antibodies specifically engineered for high-affinity tumor receptor binding.
* Dual-action immune activation designed to minimize off-target toxicity.
* Proprietary nanoparticle delivery vehicle ensuring targeted cellular uptake.

Clinical Pipeline Progress:
ACU-402 represents our lead oncology candidate with an 88% overall response rate demonstrated across randomized Phase 3 cohorts.

Safety Notice and Regulatory Disclaimer:
All investigational agents described on this website are currently undergoing controlled clinical trials. This material is provided for informational and scientific exchange purposes only."""

    parsed_2 = document_parser.parse_direct_text(web_copy_text)
    sha_2 = document_parser.compute_sha256(web_copy_text.encode("utf-8"))

    sub2 = ContentSubmission(
        workspace_id=ws.id,
        submitted_by_id=admin_user.id,
        title="Corporate Website Science & Pipeline Page Copy",
        campaign_name="Corporate Rebranding",
        channel=ContentChannel.WEBSITE,
        submission_type=SubmissionType.DIRECT_TEXT,
        status=SubmissionStatus.COMPLETED,
        raw_text=parsed_2.raw_text,
        word_count=parsed_2.word_count,
        char_count=parsed_2.char_count,
        page_count=1,
        sha256_hash=sha_2,
        extraction_metadata={"source": "direct_composer", "verified_seed": True},
        processed_at=datetime.now(timezone.utc),
        processing_duration_ms=5,
    )
    db.add(sub2)
    db.flush()

    for seg in parsed_2.segments:
        db.add(
            ContentSegment(
                submission_id=sub2.id,
                segment_index=seg.segment_index,
                page_number=seg.page_number,
                segment_type=seg.segment_type,
                segment_text=seg.segment_text,
                word_count=seg.word_count,
                char_count=seg.char_count,
            )
        )

    db.commit()

