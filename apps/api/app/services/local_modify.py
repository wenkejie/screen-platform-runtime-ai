from __future__ import annotations

import hashlib
import json
import re
import shutil
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from app.config import get_settings
from app.schemas.common import ApiError, ErrorCodes
from app.services.component_inventory import assert_allowed_write
from app.services.project_generator.emit_vue import _safe_ident
from app.storage import assert_under_storage

Action = Literal["chart_type", "color", "title", "noop"]


@dataclass
class ModifyIntent:
    action: Action
    value: str | None = None


@dataclass
class PatchResult:
    changed_files: list[str]
    diff_summary: str
    before_sha: str
    after_sha: str
    backup_path: str | None
    intent: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def parse_intent(instruction: str) -> ModifyIntent:
    text = (instruction or "").strip().lower()
    if not text:
        return ModifyIntent(action="noop")

    # Chart type
    if any(k in text for k in ("折线", "line", "smooth line", "平滑折线")):
        return ModifyIntent(action="chart_type", value="line")
    if any(k in text for k in ("柱状", "柱形", "bar", "histogram")):
        return ModifyIntent(action="chart_type", value="bar")

    # Color
    color_map = {
        "绿色": "#10b981",
        "green": "#10b981",
        "红色": "#f87171",
        "red": "#f87171",
        "紫色": "#a78bfa",
        "purple": "#a78bfa",
        "琥珀": "#fbbf24",
        "黄色": "#fbbf24",
        "yellow": "#fbbf24",
        "青色": "#00CFFF",
        "cyan": "#00CFFF",
        "蓝色": "#38bdf8",
        "blue": "#38bdf8",
    }
    for key, hex_color in color_map.items():
        if key in text and any(w in text for w in ("颜色", "color", "改成", "改为", "换成")):
            return ModifyIntent(action="color", value=hex_color)
    hex_match = re.search(r"#([0-9a-fA-F]{6})", instruction or "")
    if hex_match and any(w in text for w in ("颜色", "color", "改成", "改为")):
        return ModifyIntent(action="color", value=f"#{hex_match.group(1)}")

    # Title
    title_match = re.search(
        r"(?:标题|title)\s*(?:改成|改为|换成|to)\s*[「\"']?([^「\"'\n]+)[」\"']?",
        instruction or "",
        re.I,
    )
    if title_match:
        return ModifyIntent(action="title", value=title_match.group(1).strip())

    return ModifyIntent(action="noop")


def _sha(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]


def _extract_option_block(content: str, ident: str) -> tuple[int, int, str] | None:
    marker = f"const option_{ident} = computed"
    start = content.find(marker)
    if start < 0:
        return None
    # Find matching closing `});` for computed arrow — naive scan to next `\n});`
    end_token = "\n});"
    end = content.find(end_token, start)
    if end < 0:
        return None
    end = end + len(end_token)
    return start, end, content[start:end]


def _patch_option_block(block: str, intent: ModifyIntent) -> str:
    if intent.action == "chart_type" and intent.value in {"line", "bar"}:
        return re.sub(
            r"type:\s*'(bar|line)'",
            f"type: '{intent.value}'",
            block,
            count=1,
        )
    if intent.action == "color" and intent.value:
        return re.sub(
            r"itemStyle:\s*\{\s*color:\s*\"[^\"]+\"\s*\}",
            f'itemStyle: {{ color: "{intent.value}" }}',
            block,
            count=1,
        )
    if intent.action == "title" and intent.value is not None:
        return re.sub(
            r"title:\s*\{\s*text:\s*\"[^\"]*\"",
            f'title: {{ text: {json.dumps(intent.value, ensure_ascii=False)}',
            block,
            count=1,
        )
    return block


def backup_file(path: Path, *, settings=None) -> Path:
    cfg = settings or get_settings()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f")
    backup = path.with_name(f"{path.name}.bak-{stamp}")
    n = 0
    while backup.exists():
        n += 1
        backup = path.with_name(f"{path.name}.bak-{stamp}-{n}")
    assert_under_storage(backup, cfg)
    shutil.copy2(path, backup)
    return backup


def find_latest_backup(path: Path) -> Path | None:
    parent = path.parent
    prefix = f"{path.name}.bak-"
    backups = sorted(
        [p for p in parent.glob(f"{path.name}.bak-*") if p.is_file()],
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    # Prefer exact prefix matches
    backups = [p for p in backups if p.name.startswith(prefix)]
    return backups[0] if backups else None


def apply_patch(
    app_dir: Path,
    component_id: str,
    instruction: str,
    *,
    settings=None,
) -> PatchResult:
    cfg = settings or get_settings()
    relative = assert_allowed_write("src/views/Screen.vue")
    target = assert_under_storage(app_dir / relative, cfg)
    if not target.is_file():
        raise ApiError("Screen.vue missing", code=ErrorCodes.BAD_REQUEST)

    intent = parse_intent(instruction)
    if intent.action == "noop":
        raise ApiError(
            "instruction not understood; try chart type / color / title change",
            code=ErrorCodes.BAD_REQUEST,
        )

    original = target.read_text(encoding="utf-8")
    before_sha = _sha(original)
    ident = _safe_ident(component_id)
    extracted = _extract_option_block(original, ident)
    if extracted is None:
        # KPI-only components: allow title via data-component-id KpiCard
        if intent.action == "title" and intent.value is not None:
            pattern = (
                rf'(data-component-id="{re.escape(component_id)}"[^>]*>\s*'
                rf"<KpiCard title=)(\"[^\"]*\"|'[^']*')"
            )
            new_content, n = re.subn(
                pattern,
                rf'\1{json.dumps(intent.value, ensure_ascii=False)}',
                original,
                count=1,
            )
            if n == 0:
                raise ApiError(
                    f"component block not found for {component_id}",
                    code=ErrorCodes.BAD_REQUEST,
                )
        else:
            raise ApiError(
                f"chart option block not found for {component_id}",
                code=ErrorCodes.BAD_REQUEST,
            )
    else:
        start, end, block = extracted
        patched_block = _patch_option_block(block, intent)
        if patched_block == block:
            raise ApiError(
                "patch produced no change for this intent/component",
                code=ErrorCodes.BAD_REQUEST,
            )
        new_content = original[:start] + patched_block + original[end:]

    backup = backup_file(target, settings=cfg)
    target.write_text(new_content, encoding="utf-8")
    after_sha = _sha(new_content)
    summary = f"{intent.action}={intent.value} on {component_id}"
    return PatchResult(
        changed_files=[relative],
        diff_summary=summary,
        before_sha=before_sha,
        after_sha=after_sha,
        backup_path=str(backup),
        intent=asdict(intent),
    )


def rollback_latest_screen(app_dir: Path, *, settings=None) -> dict[str, Any]:
    cfg = settings or get_settings()
    relative = "src/views/Screen.vue"
    target = assert_under_storage(app_dir / relative, cfg)
    backup = find_latest_backup(target)
    if backup is None:
        raise ApiError("no modify backup found", code=ErrorCodes.NOT_FOUND, status_code=404)
    assert_under_storage(backup, cfg)
    before = target.read_text(encoding="utf-8") if target.is_file() else ""
    shutil.copy2(backup, target)
    after = target.read_text(encoding="utf-8")
    return {
        "restored_from": str(backup),
        "changed_files": [relative],
        "before_sha": _sha(before),
        "after_sha": _sha(after),
    }


def repair_from_qa_issues(app_dir: Path, issues: list[dict[str, Any]] | None) -> PatchResult | None:
    """Deterministic repair hook: if Screen.vue has empty series type glitches, normalize to line."""
    screen = app_dir / "src" / "views" / "Screen.vue"
    if not screen.is_file():
        return None
    content = screen.read_text(encoding="utf-8")
    if "type: ''" in content or 'type: ""' in content:
        new_content = content.replace("type: ''", "type: 'line'").replace(
            'type: ""', "type: 'line'"
        )
        if new_content != content:
            backup = backup_file(screen)
            screen.write_text(new_content, encoding="utf-8")
            return PatchResult(
                changed_files=["src/views/Screen.vue"],
                diff_summary="repair empty chart type -> line",
                before_sha=_sha(content),
                after_sha=_sha(new_content),
                backup_path=str(backup),
                intent={"action": "chart_type", "value": "line", "source": "qa_repair"},
            )
    # No-op when nothing to fix — caller still increments repair_count
    _ = issues
    return None
