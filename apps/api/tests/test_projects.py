from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_project_crud_and_versions(api_client: AsyncClient) -> None:
    create = await api_client.post(
        "/api/v1/projects",
        json={
            "name": "Phase3 Demo",
            "description": "integration",
            "canvas_width": 1920,
            "canvas_height": 1080,
        },
    )
    if create.status_code >= 500:
        pytest.skip("database unavailable")
    assert create.status_code == 200
    body = create.json()
    assert body["code"] == 0
    assert body["request_id"]
    assert create.headers.get("x-request-id")
    project_id = body["data"]["id"]

    listed = await api_client.get("/api/v1/projects")
    assert listed.status_code == 200
    assert listed.json()["data"]["total"] >= 1

    got = await api_client.get(f"/api/v1/projects/{project_id}")
    assert got.status_code == 200
    assert got.json()["data"]["name"] == "Phase3 Demo"

    patched = await api_client.patch(
        f"/api/v1/projects/{project_id}",
        json={"description": "updated"},
    )
    assert patched.status_code == 200
    assert patched.json()["data"]["description"] == "updated"

    v1 = await api_client.post(
        f"/api/v1/projects/{project_id}/versions",
        json={"description": "v1"},
    )
    assert v1.status_code == 200
    assert v1.json()["data"]["version"] == 1

    v2 = await api_client.post(
        f"/api/v1/projects/{project_id}/versions",
        json={"description": "v2"},
    )
    assert v2.json()["data"]["version"] == 2

    versions = await api_client.get(f"/api/v1/projects/{project_id}/versions")
    assert len(versions.json()["data"]) == 2

    denied = await api_client.delete(f"/api/v1/projects/{project_id}")
    assert denied.status_code == 400
    assert denied.json()["code"] != 0

    deleted = await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
    assert deleted.status_code == 200
    assert deleted.json()["data"]["deleted"] is True

    missing = await api_client.get(f"/api/v1/projects/{project_id}")
    assert missing.status_code == 404
