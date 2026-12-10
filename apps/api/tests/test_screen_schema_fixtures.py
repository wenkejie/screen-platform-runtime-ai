from __future__ import annotations

import json
from pathlib import Path

from app.screen_schema.validate import validate_screen_schema

FIXTURES = (
    Path(__file__).resolve().parents[3] / "packages" / "screen-schema" / "fixtures"
)


def test_python_accepts_shared_valid_fixtures() -> None:
    for name in ("valid-minimal.json", "valid-full.json"):
        payload = json.loads((FIXTURES / name).read_text(encoding="utf-8"))
        result = validate_screen_schema(payload)
        assert result.ok, result.errors


def test_python_rejects_missing_canvas_with_path() -> None:
    payload = json.loads((FIXTURES / "invalid-missing-canvas.json").read_text(encoding="utf-8"))
    result = validate_screen_schema(payload)
    assert not result.ok
    assert result.errors
    assert any("canvas" in err.path for err in result.errors)
