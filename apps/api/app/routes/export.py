from __future__ import annotations

import uuid

from fastapi import APIRouter, Query
from fastapi.responses import FileResponse

from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.schemas.export import (
    CheckpointRequest,
    CheckpointResponse,
    ExportRequest,
    ExportResponse,
    RestoreResponse,
)
from app.services import project_checkpoint as checkpoints
from app.services import project_export as exports

router = APIRouter(prefix="/projects", tags=["export"])


def ok(data, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


@router.post("/{project_id}/checkpoints", response_model=ApiResponse[CheckpointResponse])
async def create_project_checkpoint(
    project_id: uuid.UUID,
    body: CheckpointRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[CheckpointResponse]:
    project = await load_project_or_404(session, project_id)
    row = await checkpoints.create_checkpoint(
        session,
        project,
        kind=body.kind or "checkpoint",
        note=body.note,
    )
    return ok(
        CheckpointResponse(
            id=str(row.id),
            project_id=str(row.project_id),
            version=row.version,
            git_commit=row.git_commit,
            description=row.description,
            created_at=row.created_at.isoformat() if row.created_at else "",
        ),
        request_id,
    )


@router.post(
    "/{project_id}/versions/{version}/restore",
    response_model=ApiResponse[RestoreResponse],
)
async def restore_project_version(
    project_id: uuid.UUID,
    version: int,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[RestoreResponse]:
    project = await load_project_or_404(session, project_id)
    result = await checkpoints.restore_checkpoint(session, project, version)
    return ok(RestoreResponse(**result), request_id)


@router.post("/{project_id}/export", response_model=ApiResponse[ExportResponse])
async def export_project(
    project_id: uuid.UUID,
    body: ExportRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ExportResponse]:
    project = await load_project_or_404(session, project_id)
    result = await exports.export_project_zip(
        session,
        project,
        run_verify=body.run_verify,
        include_qa_report=body.include_qa_report,
        note=body.note,
    )
    return ok(
        ExportResponse(
            **result,
            download_path=(
                f"/api/v1/projects/{project_id}/export/download?name={result['filename']}"
            ),
        ),
        request_id,
    )


@router.get("/{project_id}/export/download")
async def download_export(
    project_id: uuid.UUID,
    session: SessionDep,
    name: str = Query(..., min_length=1, max_length=255),
) -> FileResponse:
    await load_project_or_404(session, project_id)
    if "/" in name or "\\" in name or ".." in name:
        raise ApiError("invalid export name", code=ErrorCodes.BAD_REQUEST)
    path = exports.resolve_export_file(project_id, name)
    return FileResponse(
        path,
        media_type="application/zip",
        filename=path.name,
    )
