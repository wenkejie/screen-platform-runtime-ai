from __future__ import annotations

import hashlib
import re
import uuid
from pathlib import Path

from app.config import Settings, get_settings
from app.schemas.common import ApiError, ErrorCodes

ALLOWED_MIME_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MiB

_UNSAFE_CHARS = re.compile(r"[^A-Za-z0-9._-]+")


def resolve_storage_root(settings: Settings | None = None) -> Path:
    cfg = settings or get_settings()
    root = Path(cfg.storage_root)
    if not root.is_absolute():
        # apps/api/app/storage.py -> repo root is parents[3]
        repo_root = Path(__file__).resolve().parents[3]
        root = (repo_root / root).resolve()
    else:
        root = root.resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def sanitize_filename(name: str) -> str:
    normalized = name.replace("\\", "/").replace("\x00", "")
    base = Path(normalized).name  # strip directories / traversal
    cleaned = _UNSAFE_CHARS.sub("_", base).strip("._")
    if cleaned == "" or cleaned in {".", ".."}:
        return "upload.bin"
    return cleaned[:180]


def assert_under_storage(path: Path, settings: Settings | None = None) -> Path:
    root = resolve_storage_root(settings)
    resolved = path.resolve()
    try:
        resolved.relative_to(root)
    except ValueError as exc:
        raise ApiError(
            "path escapes storage root",
            code=ErrorCodes.BAD_REQUEST,
            status_code=400,
        ) from exc
    return resolved


def build_upload_path(
    project_id: uuid.UUID,
    original_name: str,
    mime_type: str,
    settings: Settings | None = None,
) -> tuple[Path, str]:
    if mime_type not in ALLOWED_MIME_TYPES:
        raise ApiError(
            f"unsupported media type: {mime_type}",
            code=ErrorCodes.UNSUPPORTED_MEDIA,
            status_code=415,
        )
    safe = sanitize_filename(original_name)
    ext = ALLOWED_MIME_TYPES[mime_type]
    if not safe.lower().endswith(ext):
        safe = f"{safe}{ext}"
    root = resolve_storage_root(settings)
    directory = root / "uploads" / str(project_id)
    directory.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}_{safe}"
    absolute = assert_under_storage(directory / filename, settings)
    # store relative path from storage root for DB
    relative = absolute.relative_to(root).as_posix()
    return absolute, relative


def write_upload(
    absolute: Path,
    data: bytes,
    settings: Settings | None = None,
) -> str:
    if len(data) > MAX_UPLOAD_BYTES:
        raise ApiError(
            f"file too large (max {MAX_UPLOAD_BYTES} bytes)",
            code=ErrorCodes.PAYLOAD_TOO_LARGE,
            status_code=413,
        )
    assert_under_storage(absolute, settings)
    absolute.write_bytes(data)
    return hashlib.sha256(data).hexdigest()
