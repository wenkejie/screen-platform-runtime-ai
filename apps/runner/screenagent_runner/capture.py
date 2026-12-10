from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from screenagent_runner.checks import collect_overflows


@dataclass
class CaptureResult:
    screenshot_path: str
    console_errors: list[dict[str, Any]] = field(default_factory=list)
    page_errors: list[str] = field(default_factory=list)
    network_failures: list[dict[str, Any]] = field(default_factory=list)
    overflows: list[dict[str, Any]] = field(default_factory=list)
    ok: bool = True
    error: str | None = None


def capture_page(
    base_url: str,
    screenshot_path: Path,
    *,
    viewport_width: int = 1920,
    viewport_height: int = 1080,
    navigation_timeout_ms: int = 30_000,
) -> CaptureResult:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        return CaptureResult(
            screenshot_path="",
            ok=False,
            error=f"playwright not installed: {exc}",
        )

    console_errors: list[dict[str, Any]] = []
    page_errors: list[str] = []
    network_failures: list[dict[str, Any]] = []
    overflows: list[dict[str, Any]] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(
                viewport={"width": viewport_width, "height": viewport_height}
            )
            page.on(
                "console",
                lambda msg: console_errors.append(
                    {"type": msg.type, "text": msg.text}
                )
                if msg.type in {"error", "warning"}
                else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "requestfailed",
                lambda req: network_failures.append(
                    {
                        "url": req.url,
                        "failure": (req.failure or "")[:300],
                    }
                ),
            )
            page.goto(base_url, wait_until="networkidle", timeout=navigation_timeout_ms)
            page.wait_for_timeout(500)
            screenshot_path.parent.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(screenshot_path), full_page=False)
            overflows = collect_overflows(page)
            browser.close()
    except Exception as exc:  # noqa: BLE001 — surface to QA report
        return CaptureResult(
            screenshot_path=str(screenshot_path) if screenshot_path.exists() else "",
            console_errors=console_errors,
            page_errors=page_errors,
            network_failures=network_failures,
            overflows=overflows,
            ok=False,
            error=str(exc),
        )

    return CaptureResult(
        screenshot_path=str(screenshot_path),
        console_errors=console_errors,
        page_errors=page_errors,
        network_failures=network_failures,
        overflows=overflows,
        ok=True,
    )
