from __future__ import annotations

import json
from pathlib import Path

import pytest
from httpx import AsyncClient

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "screen-schema" / "fixtures"
)


@pytest.mark.asyncio
async def test_generate_endpoint(api_client: AsyncClient, tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "Gen Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    schema = json.loads((FIXTURES / "valid-minimal.json").read_text(encoding="utf-8"))
    resp = await api_client.post(
        f"/api/v1/projects/{project_id}/generate",
        json={"schema_json": schema, "run_verify": False},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()["data"]
    assert data["workspace_path"]
    assert "src/views/Screen.vue" in data["files"]
    assert Path(data["workspace_path"], "package.json").exists()

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
