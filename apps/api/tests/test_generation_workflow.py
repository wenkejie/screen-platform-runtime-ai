from __future__ import annotations

import asyncio
import time

import pytest
from httpx import AsyncClient


async def _wait_status(
    client: AsyncClient,
    task_id: str,
    targets: set[str],
    *,
    timeout: float = 60.0,
) -> dict:
    deadline = time.monotonic() + timeout
    last = {}
    while time.monotonic() < deadline:
        resp = await client.get(f"/api/v1/generation/tasks/{task_id}")
        assert resp.status_code == 200, resp.text
        last = resp.json()["data"]
        if last["status"] in targets:
            return last
        await asyncio.sleep(0.15)
    raise AssertionError(f"timeout waiting {targets}, last={last}")


@pytest.mark.asyncio
async def test_generation_text_approve_succeeds(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "WF Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    task_resp = await api_client.post(
        "/api/v1/generation/tasks",
        json={
            "project_id": project_id,
            "source_mode": "text",
            "text": "暗色科技风运行总览",
        },
    )
    assert task_resp.status_code == 200, task_resp.text
    task_id = task_resp.json()["data"]["id"]

    waiting = await _wait_status(
        api_client, task_id, {"awaiting_approval", "failed", "cancelled"}
    )
    assert waiting["status"] == "awaiting_approval"
    assert waiting["awaiting_approval"] is True

    approve = await api_client.post(
        f"/api/v1/generation/tasks/{task_id}/approve",
        json={"approve": True},
    )
    assert approve.status_code == 200, approve.text

    done = await _wait_status(api_client, task_id, {"succeeded", "failed"})
    assert done["status"] == "succeeded"
    assert done["workspace_path"]
    assert done["progress"] == 100

    arts = await api_client.get(f"/api/v1/generation/tasks/{task_id}/artifacts")
    assert arts.status_code == 200
    assert arts.json()["data"]["workspace_path"]
    assert arts.json()["data"]["schema_json"]

    event_names = [e["event"] for e in done.get("events") or []]
    assert "agent_started" in event_names
    assert "progress" in event_names
    assert "task_completed" in event_names

    # SSE: terminal task replays then closes
    sse_events: list[str] = []
    async with api_client.stream("GET", f"/api/v1/tasks/{task_id}/events") as stream:
        async for line in stream.aiter_lines():
            if line.startswith("event:"):
                sse_events.append(line.split(":", 1)[1].strip())
            if "task_completed" in sse_events:
                break
    assert "agent_started" in sse_events
    assert "progress" in sse_events
    assert "task_completed" in sse_events

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
@pytest.mark.asyncio
async def test_generation_cancel(api_client: AsyncClient, tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "Cancel Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    task_resp = await api_client.post(
        "/api/v1/generation/tasks",
        json={"project_id": project_id, "source_mode": "text", "text": "cancel me"},
    )
    assert task_resp.status_code == 200, task_resp.text
    task_id = task_resp.json()["data"]["id"]

    await asyncio.sleep(0.05)
    cancel = await api_client.post(f"/api/v1/generation/tasks/{task_id}/cancel")
    assert cancel.status_code == 200, cancel.text
    assert cancel.json()["data"]["status"] == "cancelled"

    final = await _wait_status(api_client, task_id, {"cancelled", "failed", "succeeded"})
    assert final["status"] == "cancelled"

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")


@pytest.mark.asyncio
async def test_generation_repair_limit(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "Repair Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    task_resp = await api_client.post(
        "/api/v1/generation/tasks",
        json={
            "project_id": project_id,
            "source_mode": "text",
            "text": "always fail qa",
            "force_qa_always_fail": True,
        },
    )
    assert task_resp.status_code == 200, task_resp.text
    task_id = task_resp.json()["data"]["id"]

    failed = await _wait_status(api_client, task_id, {"failed", "succeeded"}, timeout=90.0)
    assert failed["status"] == "failed"
    assert failed["repair_count"] >= 3
    assert "repair" in (failed.get("error") or "") or failed["repair_count"] >= 3

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")


@pytest.mark.asyncio
async def test_generation_one_repair_then_approve(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "OneRepair"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]

    task_resp = await api_client.post(
        "/api/v1/generation/tasks",
        json={
            "project_id": project_id,
            "source_mode": "text",
            "text": "one repair",
            "force_qa_fail": True,
        },
    )
    assert task_resp.status_code == 200, task_resp.text
    task_id = task_resp.json()["data"]["id"]

    waiting = await _wait_status(
        api_client, task_id, {"awaiting_approval", "failed"}, timeout=90.0
    )
    assert waiting["status"] == "awaiting_approval"
    assert waiting["repair_count"] >= 1

    await api_client.post(
        f"/api/v1/generation/tasks/{task_id}/approve", json={"approve": True}
    )
    done = await _wait_status(api_client, task_id, {"succeeded", "failed"})
    assert done["status"] == "succeeded"

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
