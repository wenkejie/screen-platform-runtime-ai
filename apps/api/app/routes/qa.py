from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Query

from app.config import get_settings
from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.models import Evaluation
from app.schemas.common import ApiResponse, ErrorCodes
from app.schemas.qa import QaResultRead, RunQaRequest, RunQaResponse
from app.services import qa_runner
from app.storage import assert_under_storage, resolve_storage_root

router = APIRouter(prefix="/projects", tags=["qa"])


def ok(data, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


@router.post("/{project_id}/qa", response_model=ApiResponse[RunQaResponse])
async def run_project_qa(
    project_id: uuid.UUID,
    body: RunQaRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[RunQaResponse]:
    project = await load_project_or_404(session, project_id)
    cfg = get_settings()
    app_dir = qa_runner.resolve_app_dir(project, cfg)
    out_root = qa_runner.qa_out_dir(project.id, cfg)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    run_dir = assert_under_storage(out_root / stamp, cfg)
    reference = await qa_runner.resolve_reference_path(
        session, project.id, body.reference_asset_id, cfg
    )
    workspace_root = assert_under_storage(
        resolve_storage_root(cfg) / "workspaces" / str(project.id),
        cfg,
    )

    report = await asyncio.to_thread(
        qa_runner.run_qa_sync,
        app_dir=app_dir,
        out_dir=run_dir,
        reference_image=reference,
        run_install=body.run_install,
        run_build=body.run_build,
        run_typecheck=body.run_typecheck,
        skip_browser=body.skip_browser,
        port=body.port,
        workspace_root=workspace_root,
    )

    screenshot = (report.get("screenshots") or {}).get("actual")
    score_val = report.get("visual_score")
    evaluation = Evaluation(
        project_id=project.id,
        task_id=None,
        score=Decimal(str(score_val)) if score_val is not None else None,
        details=report,
        screenshot_path=screenshot,
    )
    session.add(evaluation)
    await session.commit()
    await session.refresh(evaluation)

    return ok(
        RunQaResponse(
            ok=bool(report.get("ok")),
            evaluation_id=str(evaluation.id),
            report=report,
            screenshot_path=evaluation.screenshot_path,
        ),
        request_id,
    )


@router.get("/{project_id}/qa/results", response_model=ApiResponse[list[QaResultRead]])
async def list_project_qa_results(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
    limit: int = Query(default=20, ge=1, le=100),
) -> ApiResponse[list[QaResultRead]]:
    await load_project_or_404(session, project_id)
    rows = await qa_runner.list_evaluations(session, project_id, limit=limit)
    items = [
        QaResultRead(
            id=str(row.id),
            project_id=str(row.project_id),
            task_id=str(row.task_id) if row.task_id else None,
            score=float(row.score) if row.score is not None else None,
            screenshot_path=row.screenshot_path,
            details=row.details or {},
            created_at=row.created_at.isoformat() if row.created_at else "",
        )
        for row in rows
    ]
    return ok(items, request_id)
