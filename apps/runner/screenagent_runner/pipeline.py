from __future__ import annotations

import json
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from screenagent_runner.capture import CaptureResult, capture_page
from screenagent_runner.commands import AllowedCommand, CommandResult, run_whitelisted
from screenagent_runner.diff import DiffResult, compare_images
from screenagent_runner.preview import PreviewServer, start_preview
from screenagent_runner.workspace import WorkspaceError, assert_app_dir


@dataclass
class QaReport:
    ok: bool
    visual_score: float | None = None
    diff_ratio: float | None = None
    build: dict[str, Any] = field(default_factory=dict)
    runtime_errors: list[dict[str, Any]] = field(default_factory=list)
    overflows: list[dict[str, Any]] = field(default_factory=list)
    screenshots: dict[str, str] = field(default_factory=dict)
    commands: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    duration_ms: int = 0
    report_path: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _write_report(out_dir: Path, report: QaReport) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / "qa-report.json"
    path.write_text(json.dumps(report.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
    report.report_path = str(path)
    return path


def run_qa(
    app_dir: Path,
    out_dir: Path,
    *,
    reference_image: Path | None = None,
    run_install: bool = True,
    run_build: bool = True,
    run_typecheck: bool = False,
    port: int = 5175,
    workspace_root: Path | None = None,
    skip_browser: bool = False,
) -> QaReport:
    started = time.perf_counter()
    commands: list[CommandResult] = []
    try:
        app = assert_app_dir(app_dir, workspace_root)
    except WorkspaceError as exc:
        report = QaReport(ok=False, error=str(exc))
        report.duration_ms = int((time.perf_counter() - started) * 1000)
        _write_report(out_dir, report)
        return report

    out_dir.mkdir(parents=True, exist_ok=True)

    def _step(name: AllowedCommand) -> bool:
        result = run_whitelisted(app, name, port=port, workspace_root=workspace_root)
        commands.append(result)
        return result.ok

    if run_install and not _step(AllowedCommand.INSTALL):
        report = QaReport(
            ok=False,
            build={"ok": False, "stage": "install"},
            commands=[c.to_dict() for c in commands],
            error="pnpm install failed",
        )
        report.duration_ms = int((time.perf_counter() - started) * 1000)
        _write_report(out_dir, report)
        return report

    if run_typecheck and not _step(AllowedCommand.TYPECHECK):
        report = QaReport(
            ok=False,
            build={"ok": False, "stage": "typecheck"},
            commands=[c.to_dict() for c in commands],
            error="pnpm typecheck failed",
        )
        report.duration_ms = int((time.perf_counter() - started) * 1000)
        _write_report(out_dir, report)
        return report

    if run_build and not _step(AllowedCommand.BUILD):
        report = QaReport(
            ok=False,
            build={"ok": False, "stage": "build"},
            commands=[c.to_dict() for c in commands],
            error="pnpm build failed",
        )
        report.duration_ms = int((time.perf_counter() - started) * 1000)
        _write_report(out_dir, report)
        return report

    if skip_browser:
        report = QaReport(
            ok=True,
            build={"ok": True, "stage": "build"},
            commands=[c.to_dict() for c in commands],
            error="browser skipped",
        )
        report.duration_ms = int((time.perf_counter() - started) * 1000)
        _write_report(out_dir, report)
        return report

    preview: PreviewServer | None = None
    try:
        preview = start_preview(app, port=port, workspace_root=workspace_root)
        screenshot_path = out_dir / "actual.png"
        capture: CaptureResult = capture_page(preview.base_url, screenshot_path)
        overflows = list(capture.overflows)

        runtime_errors: list[dict[str, Any]] = []
        for item in capture.console_errors:
            if item.get("type") == "error":
                runtime_errors.append({"source": "console", **item})
        for msg in capture.page_errors:
            runtime_errors.append({"source": "pageerror", "text": msg})
        for item in capture.network_failures:
            runtime_errors.append({"source": "network", **item})
        if capture.error:
            runtime_errors.append({"source": "capture", "text": capture.error})

        screenshots: dict[str, str] = {}
        if capture.screenshot_path:
            screenshots["actual"] = capture.screenshot_path

        diff_result = DiffResult(None, None, None)
        if reference_image is not None and capture.ok and screenshot_path.is_file():
            diff_result = compare_images(
                screenshot_path,
                reference_image,
                out_dir / "diff.png",
            )
            if diff_result.diff_path:
                screenshots["diff"] = diff_result.diff_path
            screenshots["reference"] = str(reference_image)

        ok = (
            capture.ok
            and not capture.page_errors
            and not any(e.get("source") == "console" for e in runtime_errors)
            and len(overflows) == 0
        )
        if reference_image is not None and diff_result.diff_ratio is not None:
            ok = ok and diff_result.diff_ratio < 0.15

        report = QaReport(
            ok=ok,
            visual_score=diff_result.visual_score,
            diff_ratio=diff_result.diff_ratio,
            build={"ok": True, "stage": "preview"},
            runtime_errors=runtime_errors,
            overflows=overflows,
            screenshots=screenshots,
            commands=[c.to_dict() for c in commands],
            error=None if ok else (capture.error or "visual qa issues found"),
        )
    except Exception as exc:  # noqa: BLE001
        report = QaReport(
            ok=False,
            build={"ok": True, "stage": "preview"},
            commands=[c.to_dict() for c in commands],
            error=str(exc),
        )
    finally:
        if preview is not None:
            preview.stop()

    report.duration_ms = int((time.perf_counter() - started) * 1000)
    _write_report(out_dir, report)
    # rewrite with report_path included
    if report.report_path:
        Path(report.report_path).write_text(
            json.dumps(report.to_dict(), ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    return report
