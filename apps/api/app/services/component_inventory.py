from __future__ import annotations

import re
import uuid
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Project, ScreenSchema
from app.schemas.common import ApiError, ErrorCodes
from app.services.project_generator.emit_vue import _safe_ident
from app.services.qa_runner import resolve_app_dir


ALLOWED_READ_PREFIXES = (
    "src/",
    "package.json",
    "index.html",
    "vite.config.ts",
    "tsconfig.json",
    "tsconfig.app.json",
    "tsconfig.node.json",
)

ALLOWED_WRITE_RELATIVE = {
    "src/views/Screen.vue",
    "src/styles/tokens.css",
    "src/mock/data.ts",
    "src/mock/screen-meta.ts",
}


@dataclass
class ComponentInfo:
    id: str
    name: str
    type: str
    file: str
    symbol: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _components_from_schema(schema: dict[str, Any]) -> list[ComponentInfo]:
    items: list[ComponentInfo] = []
    for comp in schema.get("components") or []:
        if not isinstance(comp, dict):
            continue
        cid = str(comp.get("id") or "").strip()
        if not cid:
            continue
        ctype = str(comp.get("type") or "panel")
        name = str(comp.get("name") or (comp.get("props") or {}).get("title") or cid)
        ident = _safe_ident(cid)
        lower = ctype.lower()
        symbol = (
            f"option_{ident}"
            if ("line" in lower or "chart" in lower or "bar" in lower)
            else f"kpi_{ident}"
        )
        items.append(
            ComponentInfo(
                id=cid,
                name=name,
                type=ctype,
                file="src/views/Screen.vue",
                symbol=symbol,
            )
        )
    return items


def _components_from_screen_vue(content: str) -> list[ComponentInfo]:
    items: list[ComponentInfo] = []
    for match in re.finditer(r'data-component-id="([^"]+)"', content):
        cid = match.group(1)
        ident = _safe_ident(cid)
        is_chart = f"option_{ident}" in content
        items.append(
            ComponentInfo(
                id=cid,
                name=cid,
                type="chart" if is_chart else "kpi",
                file="src/views/Screen.vue",
                symbol=f"option_{ident}" if is_chart else f"kpi_{ident}",
            )
        )
    # Fallback: option_* symbols without data-component-id (older generates)
    if not items:
        for match in re.finditer(r"const option_([A-Za-z0-9_]+) = computed", content):
            ident = match.group(1)
            items.append(
                ComponentInfo(
                    id=ident,
                    name=ident,
                    type="chart",
                    file="src/views/Screen.vue",
                    symbol=f"option_{ident}",
                )
            )
    return items


async def load_latest_schema(
    session: AsyncSession, project_id: uuid.UUID
) -> dict[str, Any] | None:
    row = await session.scalar(
        select(ScreenSchema)
        .where(ScreenSchema.project_id == project_id)
        .order_by(ScreenSchema.version.desc())
        .limit(1)
    )
    if row is None:
        return None
    return dict(row.schema_json or {})


async def list_components(
    session: AsyncSession, project: Project
) -> list[ComponentInfo]:
    schema = await load_latest_schema(session, project.id)
    if schema and schema.get("components"):
        return _components_from_schema(schema)

    if not project.workspace_path:
        return []
    app_dir = resolve_app_dir(project)
    screen = app_dir / "src" / "views" / "Screen.vue"
    if not screen.is_file():
        return []
    return _components_from_screen_vue(screen.read_text(encoding="utf-8"))


def assert_allowed_read(relative: str) -> str:
    cleaned = relative.replace("\\", "/").lstrip("/")
    if ".." in cleaned.split("/"):
        raise ApiError("path traversal denied", code=ErrorCodes.BAD_REQUEST)
    if cleaned in ALLOWED_WRITE_RELATIVE:
        return cleaned
    if any(cleaned == p or cleaned.startswith(p) for p in ALLOWED_READ_PREFIXES):
        return cleaned
    raise ApiError("path not allowed", code=ErrorCodes.BAD_REQUEST)


def assert_allowed_write(relative: str) -> str:
    cleaned = relative.replace("\\", "/").lstrip("/")
    if cleaned not in ALLOWED_WRITE_RELATIVE:
        raise ApiError(
            f"write not allowed for {cleaned}",
            code=ErrorCodes.BAD_REQUEST,
        )
    return cleaned


def list_workspace_files(app_dir: Path) -> list[str]:
    files: list[str] = []
    for path in sorted(app_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(app_dir).as_posix()
        if rel.startswith("node_modules/") or rel.startswith("dist/"):
            continue
        if "__pycache__" in rel or rel.endswith(".bak") or ".bak-" in rel:
            continue
        try:
            assert_allowed_read(rel)
        except ApiError:
            continue
        files.append(rel)
    return files
