from __future__ import annotations

import shutil
from pathlib import Path

import pytest

from screenagent_runner.pipeline import run_qa


def _chromium_available() -> bool:
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            browser.close()
        return True
    except Exception:
        return False


@pytest.mark.skipif(shutil.which("pnpm") is None, reason="pnpm not found")
@pytest.mark.skipif(not _chromium_available(), reason="Playwright Chromium not installed")
def test_run_qa_on_template(tmp_path: Path) -> None:
    repo = Path(__file__).resolve().parents[3]
    template = repo / "templates" / "vue3-dashboard"
    app = tmp_path / "app"
    shutil.copytree(
        template,
        app,
        ignore=shutil.ignore_patterns("node_modules", "dist", ".git"),
    )
    out = tmp_path / "qa"
    report = run_qa(
        app,
        out,
        run_install=True,
        run_build=True,
        port=5191,
        workspace_root=tmp_path,
    )
    assert report.report_path
    assert Path(report.report_path).is_file()
    assert (out / "actual.png").is_file() or not report.ok
