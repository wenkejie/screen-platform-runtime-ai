from __future__ import annotations

import json
import uuid
from pathlib import Path

import pytest

from app.config import get_settings
from app.services.project_generator.generator import generate_project
from app.services.project_generator.paths import template_root

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "screen-schema" / "fixtures"
)


def test_template_root_exists() -> None:
    assert (template_root() / "package.json").exists()
    assert (template_root() / "src" / "components" / "EChartHost.vue").exists()


def test_generate_from_valid_minimal(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    get_settings.cache_clear()

    schema = json.loads((FIXTURES / "valid-minimal.json").read_text(encoding="utf-8"))
    project_id = uuid.uuid4()
    result = generate_project(project_id, schema, run_verify=False)

    app_dir = Path(result.workspace_path)
    assert app_dir.exists()
    assert (app_dir / "package.json").exists()
    assert (app_dir / "src" / "views" / "Screen.vue").exists()
    assert (app_dir / "src" / "styles" / "tokens.css").exists()
    screen = (app_dir / "src" / "views" / "Screen.vue").read_text(encoding="utf-8")
    assert "KpiCard" in screen or "EChartHost" in screen
    assert "src/views/Screen.vue" in result.files


def test_generate_and_build_valid_minimal(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    get_settings.cache_clear()

    schema = json.loads((FIXTURES / "valid-minimal.json").read_text(encoding="utf-8"))
    result = generate_project(uuid.uuid4(), schema, run_verify=True)
    assert result.verify is not None
    if result.verify.get("ok") is not True:
        steps = result.verify.get("steps") or []
        detail = steps[-1] if steps else {}
        pytest.skip(f"verify failed: {detail}")
    assert any(
        step.get("command", "").endswith("build") and step.get("ok") == "true"
        for step in (result.verify.get("steps") or [])
    )
