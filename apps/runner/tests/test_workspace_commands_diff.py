from __future__ import annotations

from pathlib import Path

import pytest
from PIL import Image

from screenagent_runner.commands import AllowedCommand, build_argv
from screenagent_runner.diff import compare_images
from screenagent_runner.workspace import WorkspaceError, assert_app_dir, resolve_under


def test_resolve_under_blocks_traversal(tmp_path: Path) -> None:
    root = tmp_path / "ws"
    root.mkdir()
    with pytest.raises(WorkspaceError):
        resolve_under(root, Path("../escape"))


def test_assert_app_dir_requires_package_json(tmp_path: Path) -> None:
    app = tmp_path / "app"
    app.mkdir()
    with pytest.raises(WorkspaceError):
        assert_app_dir(app)
    (app / "package.json").write_text("{}", encoding="utf-8")
    assert assert_app_dir(app) == app.resolve()


def test_build_argv_whitelist_only() -> None:
    argv = build_argv(AllowedCommand.BUILD)
    assert argv[-1] == "build"
    preview = build_argv(AllowedCommand.PREVIEW, port=5199)
    assert "5199" in preview
    assert "preview" in preview


def test_compare_identical_images(tmp_path: Path) -> None:
    a = tmp_path / "a.png"
    b = tmp_path / "b.png"
    diff = tmp_path / "diff.png"
    Image.new("RGB", (64, 64), color=(10, 20, 30)).save(a)
    Image.new("RGB", (64, 64), color=(10, 20, 30)).save(b)
    result = compare_images(a, b, diff)
    assert result.error is None
    assert result.diff_ratio is not None and result.diff_ratio < 0.01
    assert result.visual_score is not None and result.visual_score > 99
    assert Path(result.diff_path or "").is_file()


def test_compare_different_images(tmp_path: Path) -> None:
    a = tmp_path / "a.png"
    b = tmp_path / "b.png"
    diff = tmp_path / "diff.png"
    Image.new("RGB", (32, 32), color=(0, 0, 0)).save(a)
    Image.new("RGB", (32, 32), color=(255, 255, 255)).save(b)
    result = compare_images(a, b, diff)
    assert result.diff_ratio is not None and result.diff_ratio > 0.5
