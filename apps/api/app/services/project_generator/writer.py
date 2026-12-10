from __future__ import annotations

import shutil
from datetime import datetime, timezone
from pathlib import Path

from app.config import Settings, get_settings
from app.storage import assert_under_storage


def backup_if_exists(target: Path, settings: Settings | None = None) -> Path | None:
    cfg = settings or get_settings()
    if not target.exists():
        return None
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f")
    backup = target.parent / f"{target.name}.bak-{stamp}"
    n = 0
    while backup.exists():
        n += 1
        backup = target.parent / f"{target.name}.bak-{stamp}-{n}"
    assert_under_storage(backup, cfg)
    if target.is_dir():
        shutil.copytree(target, backup)
        shutil.rmtree(target)
    else:
        shutil.copy2(target, backup)
        target.unlink()
    return backup


def copy_template(src: Path, dest: Path, settings: Settings | None = None) -> list[str]:
    cfg = settings or get_settings()
    assert_under_storage(dest, cfg)
    dest.parent.mkdir(parents=True, exist_ok=True)
    backup_if_exists(dest, cfg)
    ignore = shutil.ignore_patterns(
        "node_modules",
        "dist",
        ".git",
        ".DS_Store",
        "*.log",
    )
    shutil.copytree(src, dest, ignore=ignore)
    written: list[str] = []
    for path in dest.rglob("*"):
        if path.is_file():
            written.append(path.relative_to(dest).as_posix())
    return written


def write_text(dest_root: Path, relative: str, content: str, settings: Settings | None = None) -> str:
    cfg = settings or get_settings()
    path = dest_root / relative
    assert_under_storage(path, cfg)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return relative
