import hashlib
from typing import Union


def generate_sha256_fingerprint(data: Union[str, bytes]) -> str:
    """
    Computes a deterministic SHA-256 hex digest for document content,
    verification logs, and approval passport stamps.
    """
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()

