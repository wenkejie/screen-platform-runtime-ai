from __future__ import annotations

import json
from pathlib import Path

import pytest
from httpx import AsyncClient

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "screen-schema" / "fixtures"
)


@pytest.mark.asyncio
async def test_project_qa_skip_browser(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "QA Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    schema = json.loads((FIXTURES / "valid-minimal.json").read_text(encoding="utf-8"))
    gen = await api_client.post(
        f"/api/v1/projects/{project_id}/generate",
        json={"schema_json": schema, "run_verify": False},
    )
    assert gen.status_code == 200, gen.text

    qa = await api_client.post(
        f"/api/v1/projects/{project_id}/qa",
        json={
            "run_install": True,
            "run_build": True,
            "skip_browser": True,
        },
    )
    # install/build may fail if pnpm missing — still expect structured response or skip
    if qa.status_code >= 500:
        pytest.skip(f"qa endpoint error: {qa.text}")
    assert qa.status_code == 200, qa.text
    body = qa.json()["data"]
    assert "evaluation_id" in body
    assert "report" in body
    assert body["report"].get("commands")

    listed = await api_client.get(f"/api/v1/projects/{project_id}/qa/results")
    assert listed.status_code == 200
    assert len(listed.json()["data"]) >= 1

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")


@pytest.mark.asyncio
async def test_qa_requires_workspace(api_client: AsyncClient) -> None:
    created = await api_client.post("/api/v1/projects", json={"name": "No WS"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]
    qa = await api_client.post(
        f"/api/v1/projects/{project_id}/qa",
        json={"skip_browser": True, "run_install": False, "run_build": False},
    )
    assert qa.status_code == 400
    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
