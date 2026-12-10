from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health_endpoint_shape(api_client: AsyncClient) -> None:
    response = await api_client.get("/health")

    assert response.status_code in (200, 503)
    body = response.json()
    assert set(body.keys()) >= {"status", "postgres", "redis", "version"}
    assert body["status"] in ("ok", "degraded")
    assert body["postgres"] in ("ok", "error")
    assert body["redis"] in ("ok", "error")
    assert isinstance(body["version"], str) and body["version"]


@pytest.mark.asyncio
async def test_health_ok_when_dependencies_up(api_client: AsyncClient) -> None:
    """Integration: requires local docker compose PG + Redis."""
    response = await api_client.get("/health")

    if response.status_code == 503:
        pytest.skip("postgres/redis unavailable; start with: docker compose up -d")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["postgres"] == "ok"
    assert body["redis"] == "ok"
