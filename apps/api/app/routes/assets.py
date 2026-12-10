from __future__ import annotations

import uuid

from fastapi import APIRouter, File, Form, UploadFile
from sqlalchemy import select

from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.models import Asset
from app.schemas.assets import AssetRead
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.storage import ALLOWED_MIME_TYPES, MAX_UPLOAD_BYTES, build_upload_path, write_upload

router = APIRouter(prefix="/assets", tags=["assets"])


def ok(data, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


def to_read(asset: Asset) -> AssetRead:
    return AssetRead(
        id=asset.id,
        project_id=asset.project_id,
        asset_type=asset.asset_type,
        original_name=asset.original_name,
        file_path=asset.file_path,
        mime_type=asset.mime_type,
        file_size=asset.file_size,
        checksum=asset.checksum,
        metadata=asset.metadata_ or {},
        created_at=asset.created_at,
    )


@router.post("/upload", response_model=ApiResponse[AssetRead])
async def upload_asset(
    session: SessionDep,
    request_id: RequestIdDep,
    project_id: uuid.UUID = Form(...),
    file: UploadFile = File(...),
) -> ApiResponse[AssetRead]:
    await load_project_or_404(session, project_id)

    mime = (file.content_type or "").split(";")[0].strip().lower()
    if mime not in ALLOWED_MIME_TYPES:
        raise ApiError(
            f"unsupported media type: {mime or 'unknown'}",
            code=ErrorCodes.UNSUPPORTED_MEDIA,
            status_code=415,
        )

    raw = await file.read()
    if len(raw) == 0:
        raise ApiError("empty file", code=ErrorCodes.BAD_REQUEST, status_code=400)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise ApiError(
            f"file too large (max {MAX_UPLOAD_BYTES} bytes)",
            code=ErrorCodes.PAYLOAD_TOO_LARGE,
            status_code=413,
        )

    original = file.filename or "upload.bin"
    absolute, relative = build_upload_path(project_id, original, mime)
    checksum = write_upload(absolute, raw)

    asset = Asset(
        project_id=project_id,
        asset_type="image",
        original_name=original,
        file_path=relative,
        mime_type=mime,
        file_size=len(raw),
        checksum=checksum,
        metadata_={"safe_name": absolute.name},
    )
    session.add(asset)
    await session.commit()
    await session.refresh(asset)
    return ok(to_read(asset), request_id)


@router.get("/{asset_id}", response_model=ApiResponse[AssetRead])
async def get_asset(
    asset_id: uuid.UUID,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[AssetRead]:
    result = await session.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if asset is None:
        raise ApiError("asset not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(to_read(asset), request_id)
