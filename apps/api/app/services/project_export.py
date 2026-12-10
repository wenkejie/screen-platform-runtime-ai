from __future__ import annotations

import json
import shutil
import tempfile
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.models import Evaluation, Project
from app.schemas.common import ApiError, ErrorCodes
from app.services.project_checkpoint import IGNORE_NAMES, create_checkpoint
from app.services.project_generator.verify import verify_generated_app
from app.services.qa_runner import resolve_app_dir
from app.storage import assert_under_storage, resolve_storage_root

DELIVERY_MD = """# ScreenAgent 导出交付包

本目录是可独立运行的 Vue 3 大屏项目（由 ScreenAgent 生成）。

## 环境

- Node.js 22+（建议）
- pnpm 9+

## 启动

```bash
pnpm install
pnpm dev
```

默认预览：`http://127.0.0.1:5175`，设计画布 **1920×1080**。

生产构建：

```bash
pnpm build
pnpm preview
```

## 说明

- 图表与 KPI 使用 **Mock 数据**（`src/mock/`），不是真实业务数据。
- 视觉风格对齐暗色科技风运行总览基准。
- 请勿将本包中的密钥类文件提交到公开仓库（导出已排除 `.env*`）。

## 报告

见 `reports/`（若存在 `build.json` / `qa-summary.json`）。
"""


def _should_skip(rel: str) -> bool:
    parts = Path(rel).parts
    if any(p in IGNORE_NAMES for p in parts):
        return True
    name = Path(rel).name
    if name.startswith(".env"):
        return True
    if ".bak-" in name or name.endswith(".bak"):
        return True
    if name.endswith(".log"):
        return True
    return False


def export_dir(project_id: uuid.UUID, settings: Settings | None = None) -> Path:
    cfg = settings or get_settings()
    root = resolve_storage_root(cfg)
    target = root / "exports" / str(project_id)
    target.mkdir(parents=True, exist_ok=True)
    return assert_under_storage(target, cfg)


def resolve_export_file(
    project_id: uuid.UUID,
    relative_or_name: str,
    settings: Settings | None = None,
) -> Path:
    cfg = settings or get_settings()
    base = export_dir(project_id, cfg)
    cleaned = relative_or_name.replace("\\", "/").lstrip("/")
    if ".." in cleaned.split("/"):
        raise ApiError("path traversal denied", code=ErrorCodes.BAD_REQUEST)
    # Allow absolute under export dir, or bare filename
    candidate = Path(cleaned)
    if candidate.is_absolute():
        path = assert_under_storage(candidate, cfg)
    else:
        path = assert_under_storage(base / cleaned, cfg)
    try:
        path.relative_to(base)
    except ValueError as exc:
        raise ApiError("export path escapes project exports", code=ErrorCodes.BAD_REQUEST) from exc
    if not path.is_file():
        raise ApiError("export file not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return path


async def export_project_zip(
    session: AsyncSession,
    project: Project,
    *,
    run_verify: bool = False,
    include_qa_report: bool = True,
    note: str | None = None,
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = settings or get_settings()
    app_dir = resolve_app_dir(project, cfg)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    out_dir = export_dir(project.id, cfg)
    zip_path = assert_under_storage(out_dir / f"{stamp}-dashboard.zip", cfg)

    build_report: dict[str, Any] | None = None
    if run_verify:
        verified = verify_generated_app(app_dir)
        build_report = {"ok": verified.ok, "steps": verified.steps}

    qa_summary: dict[str, Any] | None = None
    if include_qa_report:
        evaluation = await session.scalar(
            select(Evaluation)
            .where(Evaluation.project_id == project.id)
            .order_by(Evaluation.created_at.desc())
            .limit(1)
        )
        if evaluation is not None:
            qa_summary = {
                "evaluation_id": str(evaluation.id),
                "score": float(evaluation.score) if evaluation.score is not None else None,
                "screenshot_path": evaluation.screenshot_path,
                "ok": bool((evaluation.details or {}).get("ok")),
                "error": (evaluation.details or {}).get("error"),
                "created_at": evaluation.created_at.isoformat() if evaluation.created_at else None,
            }

    files_count = 0
    with tempfile.TemporaryDirectory() as tmp:
        staging = Path(tmp) / "dashboard"
        staging.mkdir()
        for path in app_dir.rglob("*"):
            if not path.is_file():
                continue
            rel = path.relative_to(app_dir).as_posix()
            if _should_skip(rel):
                continue
            dest = staging / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, dest)
            files_count += 1

        (staging / "DELIVERY.md").write_text(DELIVERY_MD, encoding="utf-8")
        files_count += 1
        reports = staging / "reports"
        reports.mkdir(exist_ok=True)
        if build_report is not None:
            (reports / "build.json").write_text(
                json.dumps(build_report, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            files_count += 1
        else:
            (reports / "build.json").write_text(
                json.dumps({"ok": None, "status": "skipped"}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            files_count += 1
        if qa_summary is not None:
            (reports / "qa-summary.json").write_text(
                json.dumps(qa_summary, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            files_count += 1
        else:
            (reports / "qa-summary.json").write_text(
                json.dumps({"status": "skipped"}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            files_count += 1

        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for path in staging.rglob("*"):
                if path.is_file():
                    zf.write(path, arcname=path.relative_to(staging).as_posix())

    version_row = await create_checkpoint(
        session,
        project,
        kind="export",
        note=note or f"export {zip_path.name}",
        settings=cfg,
    )

    return {
        "export_path": zip_path.as_posix(),
        "filename": zip_path.name,
        "size_bytes": zip_path.stat().st_size,
        "files_count": files_count,
        "version": version_row.version,
        "sha": version_row.git_commit,
        "build": build_report,
        "qa_summary": qa_summary,
    }
