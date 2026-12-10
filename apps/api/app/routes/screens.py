from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter
from sqlalchemy import func, select

from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.models import Asset, ScreenSchema
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.schemas.screens import (
    AnalyzeScreenshotRequest,
    ConfirmRequest,
    FromInputRequest,
    RequirementsRequest,
    ScreenSchemaPatch,
    ScreenSchemaRead,
    ValidateResponseData,
    ValidationErrorItem,
)
from app.screen_schema.validate import validate_screen_schema
from app.services.model_router import AnalyzeContext, get_model_router, now_iso

router = APIRouter(tags=["screens"])


def ok(data: Any, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


async def _next_version(session: SessionDep, project_id: uuid.UUID) -> int:
    latest = await session.scalar(
        select(func.max(ScreenSchema.version)).where(ScreenSchema.project_id == project_id)
    )
    return int(latest or 0) + 1


async def _persist(
    session: SessionDep,
    *,
    project_id: uuid.UUID,
    source_type: str,
    schema_json: dict[str, Any],
) -> ScreenSchema:
    row = ScreenSchema(
        project_id=project_id,
        version=await _next_version(session, project_id),
        schema_json=schema_json,
        source_type=source_type,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row


def _read(row: ScreenSchema) -> ScreenSchemaRead:
    return ScreenSchemaRead.model_validate(row)


@router.post("/screens/analyze", response_model=ApiResponse[ScreenSchemaRead])
async def analyze_screenshot(
    body: AnalyzeScreenshotRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    project = await load_project_or_404(session, body.project_id)
    asset = await session.scalar(select(Asset).where(Asset.id == body.asset_id))
    if asset is None or asset.project_id != body.project_id:
        raise ApiError("asset not found for project", code=ErrorCodes.NOT_FOUND, status_code=404)

    ctx = AnalyzeContext(
        project_name=project.name,
        source_mode="screenshot",
        canvas_width=body.canvas.width,
        canvas_height=body.canvas.height,
        instructions=body.instructions,
        asset_id=str(body.asset_id),
    )
    schema_json = get_model_router().analyze(ctx)
    row = await _persist(
        session,
        project_id=body.project_id,
        source_type="screenshot",
        schema_json=schema_json,
    )
    return ok(_read(row), request_id)


@router.post("/screens/requirements", response_model=ApiResponse[ScreenSchemaRead])
async def parse_requirements(
    body: RequirementsRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    project = await load_project_or_404(session, body.project_id)
    ctx = AnalyzeContext(
        project_name=project.name,
        source_mode="text",
        canvas_width=body.canvas.width,
        canvas_height=body.canvas.height,
        text=body.text,
    )
    schema_json = get_model_router().analyze(ctx)
    row = await _persist(
        session,
        project_id=body.project_id,
        source_type="text",
        schema_json=schema_json,
    )
    return ok(_read(row), request_id)


@router.post("/screens/from-input", response_model=ApiResponse[ScreenSchemaRead])
async def from_input(
    body: FromInputRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    project = await load_project_or_404(session, body.project_id)

    if body.source_mode in ("screenshot", "screenshot_and_text"):
        if body.asset_id is None:
            raise ApiError("asset_id required for screenshot modes", code=ErrorCodes.BAD_REQUEST)
        asset = await session.scalar(select(Asset).where(Asset.id == body.asset_id))
        if asset is None or asset.project_id != body.project_id:
            raise ApiError("asset not found for project", code=ErrorCodes.NOT_FOUND, status_code=404)

    if body.source_mode in ("text", "screenshot_and_text") and not (body.text or "").strip():
        raise ApiError("text required for text modes", code=ErrorCodes.BAD_REQUEST)

    ctx = AnalyzeContext(
        project_name=project.name,
        source_mode=body.source_mode,
        canvas_width=body.canvas.width,
        canvas_height=body.canvas.height,
        instructions=body.instructions,
        text=body.text,
        asset_id=str(body.asset_id) if body.asset_id else None,
    )
    schema_json = get_model_router().analyze(ctx)
    row = await _persist(
        session,
        project_id=body.project_id,
        source_type=body.source_mode,
        schema_json=schema_json,
    )
    return ok(_read(row), request_id)


@router.get("/projects/{project_id}/screens", response_model=ApiResponse[list[ScreenSchemaRead]])
async def list_project_screens(
    project_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[list[ScreenSchemaRead]]:
    await load_project_or_404(session, project_id)
    result = await session.execute(
        select(ScreenSchema)
        .where(ScreenSchema.project_id == project_id)
        .order_by(ScreenSchema.version.desc())
    )
    items = [_read(row) for row in result.scalars().all()]
    return ok(items, request_id)


@router.get("/screens/{schema_id}", response_model=ApiResponse[ScreenSchemaRead])
async def get_screen_schema(
    schema_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    row = await session.scalar(select(ScreenSchema).where(ScreenSchema.id == schema_id))
    if row is None:
        raise ApiError("schema not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(_read(row), request_id)


@router.patch("/screens/{schema_id}", response_model=ApiResponse[ScreenSchemaRead])
async def patch_screen_schema(
    schema_id: uuid.UUID,
    body: ScreenSchemaPatch,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    current = await session.scalar(select(ScreenSchema).where(ScreenSchema.id == schema_id))
    if current is None:
        raise ApiError("schema not found", code=ErrorCodes.NOT_FOUND, status_code=404)

    confirmation = (current.schema_json or {}).get("confirmation") or {}
    if confirmation.get("status") == "confirmed":
        raise ApiError(
            "confirmed schema is immutable; create a new analysis instead",
            code=ErrorCodes.CONFLICT,
            status_code=409,
        )

    validated = validate_screen_schema(body.schema_json)
    if not validated.ok or validated.data is None:
        raise ApiError(
            "schema validation failed",
            code=ErrorCodes.BAD_REQUEST,
            status_code=400,
        )

    # Save as new version (immutable history)
    row = await _persist(
        session,
        project_id=current.project_id,
        source_type=current.source_type,
        schema_json=validated.data,
    )
    return ok(_read(row), request_id)


@router.post("/screens/{schema_id}/validate", response_model=ApiResponse[ValidateResponseData])
async def validate_existing(
    schema_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ValidateResponseData]:
    row = await session.scalar(select(ScreenSchema).where(ScreenSchema.id == schema_id))
    if row is None:
        raise ApiError("schema not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    result = validate_screen_schema(row.schema_json)
    if result.ok:
        return ok(
            ValidateResponseData(ok=True, schema_json=result.data, errors=[]),
            request_id,
        )
    return ok(
        ValidateResponseData(
            ok=False,
            errors=[
                ValidationErrorItem(path=e.path, message=e.message)
                for e in (result.errors or [])
            ],
        ),
        request_id,
    )


@router.post("/screens/{schema_id}/confirm", response_model=ApiResponse[ScreenSchemaRead])
async def confirm_schema(
    schema_id: uuid.UUID,
    body: ConfirmRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[ScreenSchemaRead]:
    if not body.confirm:
        raise ApiError("confirm must be true", code=ErrorCodes.BAD_REQUEST)

    current = await session.scalar(select(ScreenSchema).where(ScreenSchema.id == schema_id))
    if current is None:
        raise ApiError("schema not found", code=ErrorCodes.NOT_FOUND, status_code=404)

    payload = dict(current.schema_json or {})
    payload["confirmation"] = {"status": "confirmed", "at": now_iso()}
    validated = validate_screen_schema(payload)
    if not validated.ok or validated.data is None:
        raise ApiError("schema validation failed before confirm", code=ErrorCodes.BAD_REQUEST)

    row = await _persist(
        session,
        project_id=current.project_id,
        source_type=current.source_type,
        schema_json=validated.data,
    )
    return ok(_read(row), request_id)
