from __future__ import annotations

from pathlib import Path


class WorkspaceError(ValueError):
    """Path escapes authorized workspace root."""


def resolve_under(root: Path, candidate: Path | str) -> Path:
    """Resolve candidate and ensure it stays under root (no path traversal)."""
    base = root.resolve()
    target = (base / candidate).resolve() if not Path(candidate).is_absolute() else Path(candidate).resolve()
    try:
        target.relative_to(base)
    except ValueError as exc:
        raise WorkspaceError(f"path escapes workspace root: {target}") from exc
    return target


def assert_app_dir(app_dir: Path, workspace_root: Path | None = None) -> Path:
    resolved = app_dir.resolve()
    if not resolved.is_dir():
        raise WorkspaceError(f"app dir missing: {resolved}")
    if not (resolved / "package.json").is_file():
        raise WorkspaceError(f"package.json missing under {resolved}")
    if workspace_root is not None:
        resolve_under(workspace_root, resolved)
    return resolved
