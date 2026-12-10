from __future__ import annotations

import uuid
from pathlib import Path

from app.config import Settings, get_settings
from app.storage import assert_under_storage, resolve_storage_root


def repo_root() -> Path:
    # .../apps/api/app/services/project_generator/paths.py -> parents[5] = repo root
    return Path(__file__).resolve().parents[5]


def template_root() -> Path:
    return repo_root() / "templates" / "vue3-dashboard"


def workspace_app_dir(project_id: uuid.UUID, settings: Settings | None = None) -> Path:
    root = resolve_storage_root(settings)
    target = root / "workspaces" / str(project_id) / "app"
    return assert_under_storage(target, settings or get_settings())
