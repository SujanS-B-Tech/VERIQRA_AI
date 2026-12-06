from typing import Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.core.config import settings
from app.core.files import read_upload_bounded, validate_file_extension
from app.models.user import User
from app.models.submission import SubmissionStatus, SubmissionType, ContentChannel
from app.schemas.submission import (
    ContentSubmissionCreateTextRequest,
    ContentSubmissionListItemResponse,
    ContentSubmissionDetailResponse,
    ContentSubmissionListResponse,
)
from app.services import submission_service

router = APIRouter()


@router.get("", response_model=ContentSubmissionListResponse, summary="List submissions in a workspace")
def list_workspace_submissions(
    workspace_id: str,
    query: Optional[str] = Query(None, description="Search keyword in title, campaign, or extracted text"),
    channel: Optional[ContentChannel] = Query(None, description="Filter by distribution channel"),
    status_filter: Optional[SubmissionStatus] = Query(None, alias="status", description="Filter by processing status"),
    submission_type: Optional[SubmissionType] = Query(None, description="Filter by submission format"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentSubmissionListResponse:
    items, total = submission_service.get_submissions(
        db=db,
        workspace_id=workspace_id,
        current_user=current_user,
        query=query,
        channel=channel,
        status=status_filter,
        submission_type=submission_type,
        skip=skip,
        limit=limit,
    )
    serialized = [submission_service.serialize_submission_item(sub) for sub in items]
    return ContentSubmissionListResponse(
        items=serialized,
        total=total,
        skip=skip,
        limit=limit,
        workspace_id=workspace_id,
    )


@router.post("/text", response_model=ContentSubmissionDetailResponse, status_code=status.HTTP_201_CREATED, summary="Submit raw text content")
def submit_direct_text(
    workspace_id: str,
    data: ContentSubmissionCreateTextRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentSubmissionDetailResponse:
    sub = submission_service.create_text_submission(
        db=db,
        workspace_id=workspace_id,
        data=data,
        current_user=current_user,
    )
    return submission_service.serialize_submission_detail(sub)


@router.post("/upload", response_model=ContentSubmissionDetailResponse, status_code=status.HTTP_201_CREATED, summary="Upload and extract document or visual file")
async def upload_document_submission(
    workspace_id: str,
    file: UploadFile = File(..., description="PDF, DOCX, TXT, or Image file"),
    title: Optional[str] = Form(None, description="Optional custom title for the submission"),
    channel: ContentChannel = Form(ContentChannel.WEBSITE, description="Target marketing or publication channel"),
    campaign_name: Optional[str] = Form(None, description="Optional campaign or initiative name"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentSubmissionDetailResponse:
    original_filename = file.filename or "uploaded_document"
    validate_file_extension(original_filename, settings.ALLOWED_SUBMISSION_EXTENSIONS)
    file_bytes = await read_upload_bounded(file, settings.MAX_SUBMISSION_FILE_SIZE)
    sub = submission_service.create_file_submission(
        db=db,
        workspace_id=workspace_id,
        file_bytes=file_bytes,
        original_filename=original_filename,
        mime_type=file.content_type or "application/octet-stream",
        title=title or file.filename or "Uploaded Content",
        channel=channel,
        campaign_name=campaign_name,
        current_user=current_user,
    )
    return submission_service.serialize_submission_detail(sub)


@router.get("/{submission_id}", response_model=ContentSubmissionDetailResponse, summary="Retrieve submission details and extracted segments")
def get_submission_detail(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentSubmissionDetailResponse:
    sub = submission_service.get_submission_by_id(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
    )
    return submission_service.serialize_submission_detail(sub)


@router.post("/{submission_id}/retry", response_model=ContentSubmissionDetailResponse, summary="Retry failed or incomplete document extraction")
def retry_submission_extraction(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContentSubmissionDetailResponse:
    sub = submission_service.retry_submission_processing(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
    )
    return submission_service.serialize_submission_detail(sub)


@router.delete("/{submission_id}", summary="Delete submission and purge stored file")
def delete_submission(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    submission_service.delete_submission(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
    )
    return {"message": "Content submission successfully deleted.", "submission_id": submission_id}


@router.get("/{submission_id}/download", summary="Download verified original source document")
def download_original_document(
    workspace_id: str,
    submission_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    file_path, filename, mime_type = submission_service.get_submission_file_for_download(
        db=db,
        workspace_id=workspace_id,
        submission_id=submission_id,
        current_user=current_user,
    )
    return FileResponse(
        path=file_path,
        filename=filename,
        media_type=mime_type,
        headers={"X-Content-Type-Options": "nosniff"},
    )

