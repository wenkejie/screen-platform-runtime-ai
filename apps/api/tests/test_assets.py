from __future__ import annotations

import io

import pytest
from httpx import AsyncClient


PNG_1X1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00"
    b"\x00\x01\x01\x00\x05\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.mark.asyncio
async def test_asset_upload_and_meta(api_client: AsyncClient) -> None:
    create = await api_client.post("/api/v1/projects", json={"name": "Asset Host"})
    if create.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = create.json()["data"]["id"]

    files = {
        "file": ("../../evil.png", io.BytesIO(PNG_1X1), "image/png"),
    }
    data = {"project_id": project_id}
    uploaded = await api_client.post("/api/v1/assets/upload", data=data, files=files)
    assert uploaded.status_code == 200, uploaded.text
    payload = uploaded.json()["data"]
    assert payload["mime_type"] == "image/png"
    assert ".." not in payload["file_path"]
    assert payload["file_path"].startswith("uploads/")
    asset_id = payload["id"]

    meta = await api_client.get(f"/api/v1/assets/{asset_id}")
    assert meta.status_code == 200
    assert meta.json()["data"]["id"] == asset_id

    bad = await api_client.post(
        "/api/v1/assets/upload",
        data={"project_id": project_id},
        files={"file": ("note.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert bad.status_code == 415

    huge = await api_client.post(
        "/api/v1/assets/upload",
        data={"project_id": project_id},
        files={
            "file": (
                "big.png",
                io.BytesIO(b"x" * (10 * 1024 * 1024 + 1)),
                "image/png",
            )
        },
    )
    assert huge.status_code == 413

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
