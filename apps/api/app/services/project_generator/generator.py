from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Any

from app.config import Settings, get_settings
from app.schemas.common import ApiError, ErrorCodes
from app.screen_schema.validate import validate_screen_schema
from app.services.project_generator.emit_vue import emit_screen_vue
from app.services.project_generator.mock_data import emit_mock_ts, emit_screen_meta_ts
from app.services.project_generator.paths import template_root, workspace_app_dir
from app.services.project_generator.tokens import colors_to_css
from app.services.project_generator.verify import VerifyResult, verify_generated_app
from app.services.project_generator.writer import copy_template, write_text


@dataclass
class GenerateResult:
    workspace_path: str
    files: list[str] = field(default_factory=list)
    verify: dict[str, Any] | None = None


def generate_project(
    project_id: uuid.UUID,
    schema: dict[str, Any],
    *,
    run_verify: bool = False,
    settings: Settings | None = None,
) -> GenerateResult:
    cfg = settings or get_settings()
    validated = validate_screen_schema(schema)
    if not validated.ok or validated.data is None:
        errors = "; ".join(f"{e.path}: {e.message}" for e in (validated.errors or []))
        raise ApiError(
            f"invalid screen schema: {errors}",
            code=ErrorCodes.BAD_REQUEST,
            status_code=400,
        )
    doc = validated.data

    tmpl = template_root()
    if not tmpl.exists():
        raise ApiError(
            f"template missing: {tmpl}",
            code=ErrorCodes.INTERNAL,
            status_code=500,
        )

    dest = workspace_app_dir(project_id, cfg)
    files = copy_template(tmpl, dest, cfg)

    overlays = {
        "src/styles/tokens.css": colors_to_css(doc.get("design") or {}),
        "src/mock/data.ts": emit_mock_ts(doc),
        "src/mock/screen-meta.ts": emit_screen_meta_ts(doc),
        "src/views/Screen.vue": emit_screen_vue(doc),
    }
    for relative, content in overlays.items():
        write_text(dest, relative, content, cfg)
        if relative not in files:
            files.append(relative)

    verify_payload: dict[str, Any] | None = None
    if run_verify:
        result: VerifyResult = verify_generated_app(dest)
        verify_payload = {
            "ok": result.ok,
            "steps": result.steps,
        }

    # Update project workspace_path is caller's responsibility
    return GenerateResult(
        workspace_path=dest.as_posix(),
        files=sorted(set(files)),
        verify=verify_payload,
    )
