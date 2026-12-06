import os
import re
from typing import Iterable
from fastapi import UploadFile
from app.core.errors import BadRequestError, ForbiddenError


def sanitize_filename(filename: str) -> str:
    """Remove path separators, unsafe characters, and control bytes from filenames."""
    clean = os.path.basename(filename or "file").strip()
    clean = re.sub(r"[^a-zA-Z0-9_.\-]", "_", clean)
    clean = clean.lstrip(".")
    return (clean or "file")[:200]


def validate_file_extension(filename: str, allowed_extensions: Iterable[str]) -> str:
    """Validate and return the normalized lowercase file extension."""
    ext = os.path.splitext(filename or "")[1].lower()
    allowed = {e.lower() for e in allowed_extensions}
    if not ext or ext not in allowed:
        formatted = ", ".join(sorted(allowed))
        raise BadRequestError(
            f"Unsupported file format '{ext or 'unknown'}'. Allowed formats: {formatted}."
        )
    return ext


def resolve_safe_storage_path(root_dir: str, *parts: str) -> str:
    """Resolve a target path inside root_dir and reject any path-traversal attempt."""
    abs_root = os.path.abspath(root_dir)
    abs_target = os.path.abspath(os.path.join(abs_root, *parts))
    if os.path.commonpath([abs_root, abs_target]) != abs_root:
        raise ForbiddenError("Path traversal violation detected.")
    return abs_target


async def read_upload_bounded(
    upload: UploadFile,
    max_bytes: int,
    chunk_size: int = 65536,
) -> bytes:
    """Read an uploaded file in bounded chunks to prevent memory exhaustion DoS."""
    chunks = []
    total = 0
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            max_mb = max_bytes // (1024 * 1024)
            raise BadRequestError(
                f"File size exceeds maximum permitted limit of {max_mb}MB."
            )
        chunks.append(chunk)
    return b"".join(chunks)


def safe_delete_file(file_path: str, allowed_root: str) -> None:
    """Delete a file only if it resides safely inside allowed_root."""
    if not file_path:
        return
    try:
        abs_root = os.path.abspath(allowed_root)
        abs_target = os.path.abspath(file_path)
        if os.path.commonpath([abs_root, abs_target]) != abs_root:
            return
        if os.path.isfile(abs_target):
            os.remove(abs_target)
    except OSError:
        pass
