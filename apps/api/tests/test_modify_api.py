from __future__ import annotations

import json
import uuid
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "screen-schema" / "fixtures"
)


def _chart_schema() -> dict:
    base = json.loads((FIXTURES / "valid-minimal.json").read_text(encoding="utf-8"))
    base["components"] = [
        {
            "id": "left-bar-01",
            "name": "左侧柱图",
            "type": "bar",
            "region_id": "main",
            "rect": {"x": 40, "y": 120, "width": 480, "height": 280},
            "props": {"title": "柱图 A"},
            "data": {"source_id": "demo-mock", "mapping": {"x": "x", "y": "y"}},
            "recognition": {
                "confidence": {"type": 0.9, "position": 0.8},
                "uncertainties": [],
            },
        },
        {
            "id": "right-line-01",
            "name": "右侧折线",
            "type": "line",
            "region_id": "main",
            "rect": {"x": 560, "y": 120, "width": 480, "height": 280},
            "props": {"title": "折线 B"},
            "data": {"source_id": "demo-mock", "mapping": {"x": "x", "y": "y"}},
            "recognition": {
                "confidence": {"type": 0.9, "position": 0.8},
                "uncertainties": [],
            },
        },
    ]
    base["layout"]["regions"][0]["children"] = ["left-bar-01", "right-line-01"]
    return base


async def _upsert_schema(project_id: str, schema: dict) -> None:
    from app.db import get_engine
    from app.models import ScreenSchema

    factory = async_sessionmaker(get_engine(), expire_on_commit=False)
    pid = uuid.UUID(project_id)
    async with factory() as session:
        existing = await session.scalar(
            select(ScreenSchema)
            .where(ScreenSchema.project_id == pid)
            .order_by(ScreenSchema.version.desc())
            .limit(1)
        )
        if existing:
            existing.schema_json = schema
        else:
            session.add(
                ScreenSchema(
                    project_id=pid,
                    version=1,
                    source_type="text",
                    schema_json=schema,
                )
            )
        await session.commit()


@pytest.mark.asyncio
async def test_modify_chart_type_and_rollback(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "Modify Demo"})
    if created.status_code >= 500:
        pytest.skip("database unavailable")
    project_id = created.json()["data"]["id"]
    schema = _chart_schema()
    await _upsert_schema(project_id, schema)

    gen = await api_client.post(
        f"/api/v1/projects/{project_id}/generate",
        json={"schema_json": schema, "run_verify": False},
    )
    assert gen.status_code == 200, gen.text
    workspace = Path(gen.json()["data"]["workspace_path"])
    screen = workspace / "src" / "views" / "Screen.vue"
    original = screen.read_text(encoding="utf-8")
    assert 'data-component-id="left-bar-01"' in original

    comps = await api_client.get(f"/api/v1/projects/{project_id}/components")
    assert comps.status_code == 200, comps.text
    assert "left-bar-01" in [c["id"] for c in comps.json()["data"]]

    bad = await api_client.post(
        f"/api/v1/projects/{project_id}/modify",
        json={
            "instruction": "改为折线图",
            "target": {"component_id": "not-real-id"},
        },
    )
    assert bad.status_code == 400

    mod = await api_client.post(
        f"/api/v1/projects/{project_id}/modify",
        json={
            "instruction": "将左侧第一个柱状图改为平滑折线图，其他区域保持不变",
            "target": {"component_id": "left-bar-01"},
        },
    )
    assert mod.status_code == 200, mod.text
    assert mod.json()["data"]["ok"] is True

    updated = screen.read_text(encoding="utf-8")
    left_start = updated.find("const option_left_bar_01")
    right_start = updated.find("const option_right_line_01")
    left_block = updated[left_start:right_start]
    right_block = updated[right_start:]
    orig_right = original[original.find("const option_right_line_01") :]
    assert "type: 'line'" in left_block
    assert "type: 'bar'" not in left_block
    assert right_block == orig_right

    files = await api_client.get(f"/api/v1/projects/{project_id}/files")
    assert files.status_code == 200
    assert "src/views/Screen.vue" in files.json()["data"]

    denied = await api_client.get(
        f"/api/v1/projects/{project_id}/files/content",
        params={"path": "../etc/passwd"},
    )
    assert denied.status_code == 400

    content = await api_client.get(
        f"/api/v1/projects/{project_id}/files/content",
        params={"path": "src/views/Screen.vue"},
    )
    assert content.status_code == 200
    assert "option_left_bar_01" in content.json()["data"]["content"]

    rb = await api_client.post(f"/api/v1/projects/{project_id}/rollback")
    assert rb.status_code == 200, rb.text
    restored = screen.read_text(encoding="utf-8")
    left_start = restored.find("const option_left_bar_01")
    right_start = restored.find("const option_right_line_01")
    left_block = restored[left_start:right_start]
    assert "type: 'bar'" in left_block

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
