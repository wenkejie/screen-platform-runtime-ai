from __future__ import annotations

import hashlib
import json
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.models import Project, ProjectVersion
from app.schemas.common import ApiError, ErrorCodes
from app.services.project_generator.writer import backup_if_exists
from app.services.qa_runner import resolve_app_dir
from app.storage import assert_under_storage, resolve_storage_root

IGNORE_NAMES = {
    "node_modules",
    "dist",
    ".git",
    ".DS_Store",
    ".turbo",
    ".cache",
    "coverage",
}


def _ignore(_dir: str, names: list[str]) -> set[str]:
    skipped: set[str] = set()
    for name in names:
        if name in IGNORE_NAMES:
            skipped.add(name)
        elif name.startswith(".env"):
            skipped.add(name)
        elif ".bak-" in name or name.endswith(".bak"):
            skipped.add(name)
        elif name.endswith(".log"):
            skipped.add(name)
    return skipped


def snapshot_sha(app_dir: Path) -> str:
    digest = hashlib.sha256()
    files = sorted(p for p in app_dir.rglob("*") if p.is_file())
    for path in files:
        rel = path.relative_to(app_dir).as_posix()
        if any(part in IGNORE_NAMES for part in path.parts):
            continue
        if ".bak-" in rel or rel.startswith(".env"):
            continue
        digest.update(rel.encode("utf-8"))
        digest.update(path.read_bytes())
    return digest.hexdigest()[:16]


def checkpoint_dir(project_id: uuid.UUID, version: int, settings: Settings | None = None) -> Path:
    cfg = settings or get_settings()
    root = resolve_storage_root(cfg)
    target = root / "workspaces" / str(project_id) / "checkpoints" / f"v{version}"
    return assert_under_storage(target, cfg)


async def next_version_number(session: AsyncSession, project_id: uuid.UUID) -> int:
    latest = await session.scalar(
        select(func.coalesce(func.max(ProjectVersion.version), 0)).where(
            ProjectVersion.project_id == project_id
        )
    )
    return int(latest or 0) + 1


async def create_checkpoint(
    session: AsyncSession,
    project: Project,
    *,
    kind: str = "checkpoint",
    note: str | None = None,
    settings: Settings | None = None,
) -> ProjectVersion:
    cfg = settings or get_settings()
    app_dir = resolve_app_dir(project, cfg)
    version = await next_version_number(session, project.id)
    dest = checkpoint_dir(project.id, version, cfg)
    if dest.exists():
        shutil.rmtree(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(app_dir, dest, ignore=_ignore)
    sha = snapshot_sha(dest)
    meta: dict[str, Any] = {
        "kind": kind,
        "note": note,
        "snapshot_path": dest.as_posix(),
        "file_count": sum(1 for p in dest.rglob("*") if p.is_file()),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    row = ProjectVersion(
        project_id=project.id,
        version=version,
        git_commit=sha,
        description=json.dumps(meta, ensure_ascii=False),
    )
    session.add(row)
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(row)
    return row


async def restore_checkpoint(
    session: AsyncSession,
    project: Project,
    version: int,
    *,
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = settings or get_settings()
    row = await session.scalar(
        select(ProjectVersion).where(
            ProjectVersion.project_id == project.id,
            ProjectVersion.version == version,
        )
    )
    if row is None:
        raise ApiError("version not found", code=ErrorCodes.NOT_FOUND, status_code=404)

    snap = checkpoint_dir(project.id, version, cfg)
    if not snap.is_dir():
        # Try metadata path
        try:
            meta = json.loads(row.description or "{}")
            alt = Path(meta.get("snapshot_path") or "")
            if alt.is_dir():
                snap = assert_under_storage(alt, cfg)
            else:
                raise ApiError(
                    "checkpoint snapshot missing on disk",
                    code=ErrorCodes.NOT_FOUND,
                    status_code=404,
                )
        except json.JSONDecodeError as exc:
            raise ApiError(
                "checkpoint snapshot missing on disk",
                code=ErrorCodes.NOT_FOUND,
                status_code=404,
            ) from exc

    app_dir = resolve_app_dir(project, cfg)
    backup_if_exists(app_dir, cfg)
    app_dir.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(snap, app_dir, ignore=_ignore)
    project.workspace_path = app_dir.as_posix()
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()
    return {
        "version": version,
        "restored_from": snap.as_posix(),
        "workspace_path": app_dir.as_posix(),
        "sha": row.git_commit,
    }
