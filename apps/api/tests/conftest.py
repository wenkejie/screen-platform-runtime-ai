from __future__ import annotations

import os

import pytest
from httpx import ASGITransport, AsyncClient

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+asyncpg://screenagent:screenagent@localhost:5432/screenagent",
)
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/0")
os.environ.setdefault("API_CORS_ORIGINS", "http://localhost:5174")

from app.config import get_settings  # noqa: E402
from app.db import close_db, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.redis_client import close_redis, init_redis  # noqa: E402


@pytest.fixture
async def api_client() -> AsyncClient:
    get_settings.cache_clear()
    settings = get_settings()
    init_db(settings)
    init_redis(settings)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    await close_redis()
    await close_db()
