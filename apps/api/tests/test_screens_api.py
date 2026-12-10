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
async def test_three_modes_and_confirm(api_client: AsyncClient) -> None:
    created = await api_client.post("/api/v1/projects", json={"name": "Schema Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    text = await api_client.post(
        "/api/v1/screens/requirements",
        json={"project_id": project_id, "text": "做一个三栏运行监测大屏"},
    )
    assert text.status_code == 200, text.text
    text_body = text.json()["data"]
    assert text_body["source_type"] == "text"
    assert text_body["schema_json"]["project"]["source_mode"] == "text"
    schema_id = text_body["id"]

    upload = await api_client.post(
        "/api/v1/assets/upload",
        data={"project_id": project_id},
        files={"file": ("ref.png", io.BytesIO(PNG_1X1), "image/png")},
    )
    assert upload.status_code == 200, upload.text
    asset_id = upload.json()["data"]["id"]

    shot = await api_client.post(
        "/api/v1/screens/analyze",
        json={
            "project_id": project_id,
            "asset_id": asset_id,
            "instructions": "还原布局",
        },
    )
    assert shot.status_code == 200, shot.text

    both = await api_client.post(
        "/api/v1/screens/from-input",
        json={
            "project_id": project_id,
            "source_mode": "screenshot_and_text",
            "asset_id": asset_id,
            "text": "左侧 KPI，中央地图",
        },
    )
    assert both.status_code == 200, both.text
    assert both.json()["data"]["schema_json"]["project"]["source_mode"] == "screenshot_and_text"

    validated = await api_client.post(f"/api/v1/screens/{schema_id}/validate")
    assert validated.status_code == 200
    assert validated.json()["data"]["ok"] is True

    confirmed = await api_client.post(
        f"/api/v1/screens/{schema_id}/confirm",
        json={"confirm": True},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["data"]["schema_json"]["confirmation"]["status"] == "confirmed"
    confirmed_id = confirmed.json()["data"]["id"]

    blocked = await api_client.patch(
        f"/api/v1/screens/{confirmed_id}",
        json={"schema_json": confirmed.json()["data"]["schema_json"]},
    )
    assert blocked.status_code == 409

    listed = await api_client.get(f"/api/v1/projects/{project_id}/screens")
    assert listed.status_code == 200
    assert len(listed.json()["data"]) >= 3

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
