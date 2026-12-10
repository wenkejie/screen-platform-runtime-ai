from __future__ import annotations

from pathlib import Path

import pytest

from app.schemas.common import ApiError
from app.storage import assert_under_storage, resolve_storage_root, sanitize_filename


def test_sanitize_filename_strips_traversal() -> None:
    assert sanitize_filename("../../etc/passwd") == "passwd"
    assert sanitize_filename("a/b\\c.png") == "c.png"
    assert ".." not in sanitize_filename("../x.png")


def test_assert_under_storage_rejects_escape(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("STORAGE_ROOT", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()
    root = resolve_storage_root(get_settings())
    inside = root / "uploads" / "ok.txt"
    inside.parent.mkdir(parents=True, exist_ok=True)
    inside.write_text("ok")
    assert assert_under_storage(inside) == inside.resolve()

    with pytest.raises(ApiError):
        assert_under_storage(tmp_path.parent / "outside.txt")
