"""Whitelist local file helpers for agent nodes (no free-form shell)."""

from __future__ import annotations

from pathlib import Path

ALLOWED_RELATIVE = {
    "src/views/Screen.vue",
    "src/styles/tokens.css",
    "src/mock/data.ts",
    "src/mock/screen-meta.ts",
}


def read_allowed(app_dir: Path, relative: str) -> str:
    if relative not in ALLOWED_RELATIVE:
        raise PermissionError(f"read not allowed: {relative}")
    path = (app_dir / relative).resolve()
    if not str(path).startswith(str(app_dir.resolve())):
        raise PermissionError("path escapes app_dir")
    return path.read_text(encoding="utf-8")


def write_allowed(app_dir: Path, relative: str, content: str) -> None:
    if relative not in ALLOWED_RELATIVE:
        raise PermissionError(f"write not allowed: {relative}")
    path = (app_dir / relative).resolve()
    if not str(path).startswith(str(app_dir.resolve())):
        raise PermissionError("path escapes app_dir")
    path.write_text(content, encoding="utf-8")
