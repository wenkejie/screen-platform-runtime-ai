from __future__ import annotations

import logging

from fastapi import APIRouter, Response, status
from pydantic import BaseModel, Field

from app.config import get_settings
from app.db import check_postgres
from app.redis_client import check_redis

logger = logging.getLogger(__name__)

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: str = Field(description="ok | degraded")
    postgres: str = Field(description="ok | error")
    redis: str = Field(description="ok | error")
    version: str


@router.get("/health", response_model=HealthResponse)
async def health(response: Response) -> HealthResponse:
    settings = get_settings()
    postgres = "ok"
    redis = "ok"

    try:
        await check_postgres()
    except Exception:
        logger.exception("postgres health check failed")
        postgres = "error"

    try:
        await check_redis()
    except Exception:
        logger.exception("redis health check failed")
        redis = "error"

    ok = postgres == "ok" and redis == "ok"
    payload = HealthResponse(
        status="ok" if ok else "degraded",
        postgres=postgres,
        redis=redis,
        version=settings.api_version,
    )
    if not ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return payload
