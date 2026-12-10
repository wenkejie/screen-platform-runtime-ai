from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import get_settings
from app.db import close_db, init_db
from app.logging_config import setup_logging
from app.middleware import RequestIdMiddleware
from app.redis_client import close_redis, init_redis
from app.routes.assets import router as assets_router
from app.routes.export import router as export_router
from app.routes.generation import router as generation_router
from app.routes.health import router as health_router
from app.routes.modify import router as modify_router
from app.routes.projects import router as projects_router
from app.routes.qa import router as qa_router
from app.routes.screens import router as screens_router
from app.schemas.common import ApiError, ErrorCodes

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    setup_logging(settings.log_level)
    init_db(settings)
    init_redis(settings)
    logger.info("ScreenAgent API started (version=%s)", settings.api_version)
    try:
        yield
    finally:
        await close_redis()
        await close_db()
        logger.info("ScreenAgent API stopped")


def _request_id(request: Request) -> str:
    rid = getattr(request.state, "request_id", None)
    return rid if isinstance(rid, str) and rid else "unknown"


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)

    app = FastAPI(
        title="ScreenAgent API",
        version=settings.api_version,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(RequestIdMiddleware)

    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": exc.code,
                "message": exc.message,
                "data": None,
                "request_id": _request_id(request),
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "code": ErrorCodes.BAD_REQUEST,
                "message": "validation error",
                "data": {"errors": exc.errors()},
                "request_id": _request_id(request),
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": ErrorCodes.BAD_REQUEST if exc.status_code < 500 else ErrorCodes.INTERNAL,
                "message": str(exc.detail),
                "data": None,
                "request_id": _request_id(request),
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("unhandled error: %s", exc)
        return JSONResponse(
            status_code=500,
            content={
                "code": ErrorCodes.INTERNAL,
                "message": "internal server error",
                "data": None,
                "request_id": _request_id(request),
            },
        )

    app.include_router(health_router)
    app.include_router(projects_router, prefix="/api/v1")
    app.include_router(assets_router, prefix="/api/v1")
    app.include_router(screens_router, prefix="/api/v1")
    app.include_router(generation_router, prefix="/api/v1")
    app.include_router(qa_router, prefix="/api/v1")
    app.include_router(modify_router, prefix="/api/v1")
    app.include_router(export_router, prefix="/api/v1")
    return app


app = create_app()
