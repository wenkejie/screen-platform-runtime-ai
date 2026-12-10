from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.deps import LocalUserDep, RequestIdDep, SessionDep, load_project_or_404
from app.models import Project, ProjectVersion, ScreenSchema
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.schemas.generation import GenerateProjectData, GenerateProjectRequest
from app.schemas.projects import (
    ProjectCreate,
    ProjectListData,
    ProjectRead,
    ProjectUpdate,
    ProjectVersionCreate,
    ProjectVersionRead,
)
from app.services.project_generator import generate_project

router = APIRouter(prefix="/projects", tags=["projects"])


def ok(data, request_id: str, message: str = "success") -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message=message, data=data, request_id=request_id)


@router.post("", response_model=ApiResponse[ProjectRead])
async def create_project(
    body: ProjectCreate,
    session: SessionDep,
    user: LocalUserDep,
    request_id: RequestIdDep,
) -> ApiResponse[ProjectRead]:
    project = Project(
        owner_id=user.id,
        name=body.name.strip(),
        description=body.description,
        status=body.status,
        framework=body.framework,
        canvas_width=body.canvas_width,
        canvas_height=body.canvas_height,
    )
    session.add(project)
    await session.commit()
    await session.refresh(project)
    return ok(ProjectRead.model_validate(project), request_id)


@router.get("", response_model=ApiResponse[ProjectListData])
async def list_projects(
    session: SessionDep,
    request_id: RequestIdDep,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> ApiResponse[ProjectListData]:
    total = await session.scalar(select(func.count()).select_from(Project)) or 0
    result = await session.execute(
        select(Project).order_by(Project.updated_at.desc()).limit(limit).offset(offset)
    )
    items = [ProjectRead.model_validate(row) for row in result.scalars().all()]
    return ok(
        ProjectListData(items=items, total=int(total), limit=limit, offset=offset),
        request_id,
    )


@router.get("/{project_id}", response_model=ApiResponse[ProjectRead])
async def get_project(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ProjectRead]:
    project = await load_project_or_404(session, project_id)
    return ok(ProjectRead.model_validate(project), request_id)


@router.patch("/{project_id}", response_model=ApiResponse[ProjectRead])
async def update_project(
    project_id: uuid.UUID,
    body: ProjectUpdate,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ProjectRead]:
    project = await load_project_or_404(session, project_id)
    data = body.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(project, key, value)
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()
    await session.refresh(project)
    return ok(ProjectRead.model_validate(project), request_id)


@router.delete("/{project_id}", response_model=ApiResponse[dict])
async def delete_project(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
    confirm: bool = Query(default=False),
) -> ApiResponse[dict]:
    if not confirm:
        raise ApiError(
            "delete requires confirm=true",
            code=ErrorCodes.BAD_REQUEST,
            status_code=400,
        )
    project = await load_project_or_404(session, project_id)
    await session.delete(project)
    await session.commit()
    return ok({"id": str(project_id), "deleted": True}, request_id)


@router.get("/{project_id}/versions", response_model=ApiResponse[list[ProjectVersionRead]])
async def list_versions(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[list[ProjectVersionRead]]:
    await load_project_or_404(session, project_id)
    result = await session.execute(
        select(ProjectVersion)
        .where(ProjectVersion.project_id == project_id)
        .order_by(ProjectVersion.version.desc())
    )
    items = [ProjectVersionRead.model_validate(row) for row in result.scalars().all()]
    return ok(items, request_id)


@router.post("/{project_id}/versions", response_model=ApiResponse[ProjectVersionRead])
async def create_version(
    project_id: uuid.UUID,
    body: ProjectVersionCreate,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ProjectVersionRead]:
    await load_project_or_404(session, project_id)
    latest = await session.scalar(
        select(func.max(ProjectVersion.version)).where(ProjectVersion.project_id == project_id)
    )
    next_version = int(latest or 0) + 1
    row = ProjectVersion(
        project_id=project_id,
        version=next_version,
        description=body.description,
        git_commit=body.git_commit,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return ok(ProjectVersionRead.model_validate(row), request_id)


@router.post("/{project_id}/generate", response_model=ApiResponse[GenerateProjectData])
async def generate_vue_project(
    project_id: uuid.UUID,
    body: GenerateProjectRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[GenerateProjectData]:
    project = await load_project_or_404(session, project_id)

    schema_json = body.schema_json
    schema_version_used: int | None = None
    if schema_json is None:
        if body.schema_id is not None:
            row = await session.scalar(
                select(ScreenSchema).where(
                    ScreenSchema.id == body.schema_id,
                    ScreenSchema.project_id == project_id,
                )
            )
            if row is None:
                raise ApiError("schema not found", code=ErrorCodes.NOT_FOUND, status_code=404)
            schema_json = row.schema_json
            schema_version_used = row.version
        else:
            row = await session.scalar(
                select(ScreenSchema)
                .where(ScreenSchema.project_id == project_id)
                .order_by(ScreenSchema.version.desc())
                .limit(1)
            )
            if row is None:
                raise ApiError(
                    "no screen schema for project; pass schema_json or create one first",
                    code=ErrorCodes.BAD_REQUEST,
                    status_code=400,
                )
            schema_json = row.schema_json
            schema_version_used = row.version

    result = generate_project(
        project_id,
        schema_json,
        run_verify=body.run_verify,
    )
    project.workspace_path = result.workspace_path
    project.updated_at = datetime.now(timezone.utc)
    await session.commit()

    return ok(
        GenerateProjectData(
            workspace_path=result.workspace_path,
            files=result.files,
            verify=result.verify,
            schema_version_used=schema_version_used,
        ),
        request_id,
    )
