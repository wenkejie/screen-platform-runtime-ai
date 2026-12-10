from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.models import Asset, Evaluation, Project, TaskArtifact
from app.schemas.common import ApiError, ErrorCodes
from app.storage import assert_under_storage, resolve_storage_root

logger = logging.getLogger(__name__)


def _import_run_qa():
    from screenagent_runner.pipeline import run_qa

    return run_qa


def qa_out_dir(project_id: uuid.UUID, settings: Settings | None = None) -> Path:
    cfg = settings or get_settings()
    root = resolve_storage_root(cfg)
    target = root / "workspaces" / str(project_id) / "qa"
    return assert_under_storage(target, cfg)


def resolve_app_dir(project: Project, settings: Settings | None = None) -> Path:
    cfg = settings or get_settings()
    if not project.workspace_path:
        raise ApiError(
            "project has no workspace_path; generate first",
            code=ErrorCodes.BAD_REQUEST,
            status_code=400,
        )
    path = Path(project.workspace_path)
    if not path.is_absolute():
        path = resolve_storage_root(cfg) / path
    return assert_under_storage(path.resolve(), cfg)


async def resolve_reference_path(
    session: AsyncSession,
    project_id: uuid.UUID,
    asset_id: uuid.UUID | None,
    settings: Settings | None = None,
) -> Path | None:
    if asset_id is None:
        return None
    cfg = settings or get_settings()
    asset = await session.get(Asset, asset_id)
    if asset is None or asset.project_id != project_id:
        raise ApiError("reference asset not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    root = resolve_storage_root(cfg)
    path = assert_under_storage(root / asset.file_path, cfg)
    if not path.is_file():
        raise ApiError("reference asset file missing", code=ErrorCodes.NOT_FOUND, status_code=404)
    return path


def run_qa_sync(
    *,
    app_dir: Path,
    out_dir: Path,
    reference_image: Path | None,
    run_install: bool,
    run_build: bool,
    run_typecheck: bool,
    skip_browser: bool,
    port: int,
    workspace_root: Path,
) -> dict[str, Any]:
    run_qa = _import_run_qa()
    report = run_qa(
        app_dir,
        out_dir,
        reference_image=reference_image,
        run_install=run_install,
        run_build=run_build,
        run_typecheck=run_typecheck,
        port=port,
        workspace_root=workspace_root,
        skip_browser=skip_browser,
    )
    return report.to_dict()


async def execute_project_qa(
    session: AsyncSession,
    project: Project,
    *,
    reference_asset_id: uuid.UUID | None = None,
    task_id: uuid.UUID | None = None,
    run_install: bool = True,
    run_build: bool = True,
    run_typecheck: bool = False,
    skip_browser: bool = False,
    port: int = 5175,
    settings: Settings | None = None,
) -> tuple[Evaluation, dict[str, Any]]:
    cfg = settings or get_settings()
    app_dir = resolve_app_dir(project, cfg)
    out_dir = qa_out_dir(project.id, cfg)
    # Stamp a unique subfolder to avoid clobbering
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    run_dir = assert_under_storage(out_dir / stamp, cfg)
    reference = await resolve_reference_path(session, project.id, reference_asset_id, cfg)
    workspace_root = resolve_storage_root(cfg) / "workspaces" / str(project.id)
    workspace_root = assert_under_storage(workspace_root, cfg)

    report = run_qa_sync(
        app_dir=app_dir,
        out_dir=run_dir,
        reference_image=reference,
        run_install=run_install,
        run_build=run_build,
        run_typecheck=run_typecheck,
        skip_browser=skip_browser,
        port=port,
        workspace_root=workspace_root,
    )

    screenshot = (report.get("screenshots") or {}).get("actual")
    score_val = report.get("visual_score")
    evaluation = Evaluation(
        project_id=project.id,
        task_id=task_id,
        score=Decimal(str(score_val)) if score_val is not None else None,
        details=report,
        screenshot_path=screenshot,
    )
    session.add(evaluation)
    await session.flush()

    if task_id is not None:
        if report.get("report_path"):
            session.add(
                TaskArtifact(
                    task_id=task_id,
                    artifact_type="qa_report",
                    file_path=report["report_path"],
                    metadata_={"evaluation_id": str(evaluation.id)},
                )
            )
        if screenshot:
            session.add(
                TaskArtifact(
                    task_id=task_id,
                    artifact_type="screenshot",
                    file_path=screenshot,
                    metadata_={"evaluation_id": str(evaluation.id)},
                )
            )

    await session.commit()
    await session.refresh(evaluation)
    return evaluation, report


async def list_evaluations(
    session: AsyncSession,
    project_id: uuid.UUID,
    *,
    limit: int = 20,
) -> list[Evaluation]:
    result = await session.execute(
        select(Evaluation)
        .where(Evaluation.project_id == project_id)
        .order_by(Evaluation.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())
