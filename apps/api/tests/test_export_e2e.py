from __future__ import annotations

import io
import json
import uuid
import zipfile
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
        }
    ]
    base["layout"]["regions"][0]["children"] = ["left-bar-01"]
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
async def test_checkpoint_modify_export_restore_e2e(
    api_client: AsyncClient, tmp_path, monkeypatch
) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()

    created = await api_client.post("/api/v1/projects", json={"name": "E2E Export"})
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
    assert "type: 'bar'" in screen.read_text(encoding="utf-8")

    cp1 = await api_client.post(
        f"/api/v1/projects/{project_id}/checkpoints",
        json={"note": "before modify"},
    )
    assert cp1.status_code == 200, cp1.text
    v_before = cp1.json()["data"]["version"]

    mod = await api_client.post(
        f"/api/v1/projects/{project_id}/modify",
        json={
            "instruction": "改为折线图",
            "target": {"component_id": "left-bar-01"},
        },
    )
    assert mod.status_code == 200, mod.text
    assert "type: 'line'" in screen.read_text(encoding="utf-8")

    cp2 = await api_client.post(
        f"/api/v1/projects/{project_id}/checkpoints",
        json={"note": "after modify"},
    )
    assert cp2.status_code == 200, cp2.text

    exported = await api_client.post(
        f"/api/v1/projects/{project_id}/export",
        json={"run_verify": False, "include_qa_report": True},
    )
    assert exported.status_code == 200, exported.text
    payload = exported.json()["data"]
    assert payload["files_count"] > 0
    assert payload["filename"].endswith(".zip")
    zip_path = Path(payload["export_path"])
    assert zip_path.is_file()

    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        assert "package.json" in names
        assert "src/views/Screen.vue" in names
        assert "DELIVERY.md" in names
        assert "reports/build.json" in names
        assert "reports/qa-summary.json" in names
        assert not any(n.startswith(".env") for n in names)
        assert not any("node_modules/" in n for n in names)
        screen_bytes = zf.read("src/views/Screen.vue")
        assert b"type: 'line'" in screen_bytes

    download = await api_client.get(
        f"/api/v1/projects/{project_id}/export/download",
        params={"name": payload["filename"]},
    )
    assert download.status_code == 200
    assert download.headers["content-type"].startswith("application/zip")
    with zipfile.ZipFile(io.BytesIO(download.content), "r") as zf:
        assert "DELIVERY.md" in zf.namelist()

    bad = await api_client.get(
        f"/api/v1/projects/{project_id}/export/download",
        params={"name": "../secrets.zip"},
    )
    assert bad.status_code == 400

    restored = await api_client.post(
        f"/api/v1/projects/{project_id}/versions/{v_before}/restore"
    )
    assert restored.status_code == 200, restored.text
    # workspace path may change after backup+copy; re-read from project
    project = await api_client.get(f"/api/v1/projects/{project_id}")
    app = Path(project.json()["data"]["workspace_path"])
    assert "type: 'bar'" in (app / "src" / "views" / "Screen.vue").read_text(
        encoding="utf-8"
    )

    await api_client.delete(f"/api/v1/projects/{project_id}?confirm=true")
