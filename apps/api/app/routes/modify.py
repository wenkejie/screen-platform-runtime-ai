from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.config import get_settings
from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.models import ProjectVersion
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.schemas.modify import (
    ComponentRead,
    FileContentRead,
    ModifyRequest,
    ModifyResponse,
    RollbackResponse,
)
from app.services import component_inventory as inventory
from app.services import local_modify
from app.services.project_generator.verify import verify_generated_app
from app.services.qa_runner import resolve_app_dir, run_qa_sync, qa_out_dir
from app.storage import assert_under_storage, resolve_storage_root

router = APIRouter(prefix="/projects", tags=["modify"])


def ok(data, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


@router.get("/{project_id}/components", response_model=ApiResponse[list[ComponentRead]])
async def list_components(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[list[ComponentRead]]:
    project = await load_project_or_404(session, project_id)
    items = await inventory.list_components(session, project)
    return ok([ComponentRead(**c.to_dict()) for c in items], request_id)


@router.get("/{project_id}/files", response_model=ApiResponse[list[str]])
async def list_files(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[list[str]]:
    project = await load_project_or_404(session, project_id)
    app_dir = resolve_app_dir(project)
    return ok(inventory.list_workspace_files(app_dir), request_id)


@router.get("/{project_id}/files/content", response_model=ApiResponse[FileContentRead])
async def read_file_content(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
    path: str = Query(..., min_length=1),
) -> ApiResponse[FileContentRead]:
    project = await load_project_or_404(session, project_id)
    relative = inventory.assert_allowed_read(path)
    app_dir = resolve_app_dir(project)
    cfg = get_settings()
    target = assert_under_storage(app_dir / relative, cfg)
    if not target.is_file():
        raise ApiError("file not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(
        FileContentRead(path=relative, content=target.read_text(encoding="utf-8")),
        request_id,
    )


@router.post("/{project_id}/modify", response_model=ApiResponse[ModifyResponse])
async def modify_project(
    project_id: uuid.UUID,
    body: ModifyRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ModifyResponse]:
    project = await load_project_or_404(session, project_id)
    components = await inventory.list_components(session, project)
    ids = {c.id for c in components}
    # Also allow symbol-based ids from older generates
    ids.update({c.symbol.replace("option_", "").replace("kpi_", "") for c in components})
    cid = body.target.component_id.strip()
    if cid not in ids and not any(c.id == cid for c in components):
        # Match by symbol option_X where X == cid
        if not any(c.symbol == f"option_{cid}" or c.symbol == f"kpi_{cid}" for c in components):
            raise ApiError(
                f"component_id not in inventory: {cid}",
                code=ErrorCodes.BAD_REQUEST,
            )

    app_dir = resolve_app_dir(project)
    result = local_modify.apply_patch(app_dir, cid, body.instruction)

    next_ver = (
        await session.scalar(
            select(func.coalesce(func.max(ProjectVersion.version), 0)).where(
                ProjectVersion.project_id == project_id
            )
        )
        or 0
    ) + 1
    meta = {
        "kind": "modify",
        "instruction": body.instruction,
        "component_id": cid,
        "changed_files": result.changed_files,
        "diff_summary": result.diff_summary,
        "backup_path": result.backup_path,
        "intent": result.intent,
    }
    session.add(
        ProjectVersion(
            project_id=project_id,
            version=next_ver,
            git_commit=result.after_sha,
            description=json.dumps(meta, ensure_ascii=False),
        )
    )
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()

    verify_payload = None
    if body.run_verify:
        verified = verify_generated_app(app_dir)
        verify_payload = {"ok": verified.ok, "steps": verified.steps}

    qa_payload = None
    if body.run_qa or body.run_visual_qa:
        cfg = get_settings()
        stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        out_dir = assert_under_storage(qa_out_dir(project_id, cfg) / f"modify-{stamp}", cfg)
        workspace_root = assert_under_storage(
            resolve_storage_root(cfg) / "workspaces" / str(project_id),
            cfg,
        )
        qa_payload = run_qa_sync(
            app_dir=app_dir,
            out_dir=out_dir,
            reference_image=None,
            run_install=False,
            run_build=body.run_verify,
            run_typecheck=False,
            skip_browser=not body.run_visual_qa,
            port=5175,
            workspace_root=workspace_root,
        )

    return ok(
        ModifyResponse(
            ok=True,
            changed_files=result.changed_files,
            diff_summary=result.diff_summary,
            before_sha=result.before_sha,
            after_sha=result.after_sha,
            backup_path=result.backup_path,
            intent=result.intent,
            version=next_ver,
            verify=verify_payload,
            qa=qa_payload,
        ),
        request_id,
    )


@router.post("/{project_id}/rollback", response_model=ApiResponse[RollbackResponse])
async def rollback_project(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[RollbackResponse]:
    project = await load_project_or_404(session, project_id)
    app_dir = resolve_app_dir(project)
    restored = local_modify.rollback_latest_screen(app_dir)
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()
    return ok(RollbackResponse(ok=True, **restored), request_id)
