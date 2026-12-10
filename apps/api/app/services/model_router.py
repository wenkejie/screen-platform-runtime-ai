from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal, Protocol

from app.screen_schema.validate import validate_screen_schema

logger = logging.getLogger(__name__)

SourceMode = Literal["screenshot", "text", "screenshot_and_text"]


@dataclass
class AnalyzeContext:
    project_name: str
    source_mode: SourceMode
    canvas_width: int = 1920
    canvas_height: int = 1080
    instructions: str | None = None
    text: str | None = None
    asset_id: str | None = None


class VisionProvider(Protocol):
    def analyze_screenshot(self, ctx: AnalyzeContext) -> dict[str, Any]: ...


class TextProvider(Protocol):
    def parse_requirements(self, ctx: AnalyzeContext) -> dict[str, Any]: ...


def _base_schema(ctx: AnalyzeContext, *, uncertainties: list[str]) -> dict[str, Any]:
    title = (ctx.text or ctx.instructions or ctx.project_name).strip()
    if len(title) > 40:
        title = title[:40] + "…"
    return {
        "schema_version": "1.0.0",
        "project": {
            "name": ctx.project_name,
            "description": (ctx.text or ctx.instructions or "Mock analysis result"),
            "source_mode": ctx.source_mode,
        },
        "canvas": {
            "width": ctx.canvas_width,
            "height": ctx.canvas_height,
            "scale_mode": "contain",
            "background": "#06152B",
        },
        "design": {
            "theme": "dark-blue",
            "colors": {
                "primary": "#16B9E8",
                "background": "#06152B",
                "panel": "#0A2342",
                "text_primary": "#FFFFFF",
            },
            "grid_gap": 16,
        },
        "layout": {
            "type": "three-column" if ctx.source_mode != "text" else "single",
            "header_height": 72,
            "regions": [
                {
                    "id": "main",
                    "name": "主内容区",
                    "type": "panel",
                    "rect": {
                        "x": 24,
                        "y": 96,
                        "width": max(100, ctx.canvas_width - 48),
                        "height": max(100, ctx.canvas_height - 120),
                    },
                    "children": ["hero-kpi"],
                }
            ],
        },
        "components": [
            {
                "id": "hero-kpi",
                "name": title or "主指标",
                "type": "kpi",
                "region_id": "main",
                "rect": {"x": 40, "y": 120, "width": 360, "height": 120},
                "props": {"title": title or "主指标", "value": "—"},
                "data": {
                    "source_id": "mock-kpi",
                    "mapping": {"value": "value"},
                },
                "recognition": {
                    "confidence": {"type": 0.7, "position": 0.65},
                    "uncertainties": list(uncertainties),
                },
            }
        ],
        "assets": (
            [{"id": ctx.asset_id, "type": "image", "uri": f"asset://{ctx.asset_id}"}]
            if ctx.asset_id
            else []
        ),
        "data_sources": [
            {
                "id": "mock-kpi",
                "type": "mock",
                "description": "占位 Mock 数据，非真实业务数据",
                "fields": [{"name": "value", "type": "string"}],
            }
        ],
        "generation": {
            "framework": "vue3",
            "build_tool": "vite",
            "language": "typescript",
            "chart_library": "echarts",
            "priority": "visual_similarity",
        },
        "constraints": {
            "preserve_aspect_ratio": True,
            "avoid_overflow": True,
        },
        "uncertainties": uncertainties,
        "confirmation": {"status": "draft"},
    }


class MockVisionProvider:
    def analyze_screenshot(self, ctx: AnalyzeContext) -> dict[str, Any]:
        notes = [
            "MockVision：未调用真实视觉模型",
            "布局为占位推断，需人工确认",
        ]
        if ctx.asset_id:
            notes.append(f"参考素材 asset_id={ctx.asset_id}")
        return _base_schema(ctx, uncertainties=notes)


class MockTextProvider:
    def parse_requirements(self, ctx: AnalyzeContext) -> dict[str, Any]:
        notes = [
            "MockText：未调用真实文本模型",
            "不得将 Mock 数值当作真实业务数据",
        ]
        return _base_schema(ctx, uncertainties=notes)


class ModelRouter:
    def __init__(
        self,
        vision: VisionProvider | None = None,
        text: TextProvider | None = None,
    ) -> None:
        self.vision = vision or MockVisionProvider()
        self.text = text or MockTextProvider()

    def analyze(self, ctx: AnalyzeContext) -> dict[str, Any]:
        # Never log secrets; providers are mock by default.
        logger.info(
            "model_router.analyze mode=%s project=%s has_asset=%s has_text=%s",
            ctx.source_mode,
            ctx.project_name,
            bool(ctx.asset_id),
            bool(ctx.text),
        )
        if ctx.source_mode == "screenshot":
            raw = self.vision.analyze_screenshot(ctx)
        elif ctx.source_mode == "text":
            raw = self.text.parse_requirements(ctx)
        else:
            shot = self.vision.analyze_screenshot(ctx)
            text = self.text.parse_requirements(ctx)
            raw = self.merge(shot, text, ctx)

        result = validate_screen_schema(raw)
        if not result.ok or result.data is None:
            errors = "; ".join(f"{e.path}: {e.message}" for e in (result.errors or []))
            raise ValueError(f"provider output failed schema validation: {errors}")
        return result.data

    def merge(
        self,
        screenshot_schema: dict[str, Any],
        text_schema: dict[str, Any],
        ctx: AnalyzeContext,
    ) -> dict[str, Any]:
        merged = dict(screenshot_schema)
        merged["project"] = {
            **screenshot_schema.get("project", {}),
            "source_mode": "screenshot_and_text",
            "description": ctx.text
            or screenshot_schema.get("project", {}).get("description"),
        }
        unc: list[Any] = []
        for item in screenshot_schema.get("uncertainties", []):
            unc.append(item)
        for item in text_schema.get("uncertainties", []):
            if item not in unc:
                unc.append(item)
        unc.append("screenshot_and_text：Mock 合并，结构以截图侧为主")
        merged["uncertainties"] = unc
        merged["confirmation"] = {"status": "draft"}
        return merged


_router: ModelRouter | None = None


def get_model_router() -> ModelRouter:
    global _router
    if _router is None:
        _router = ModelRouter()
    return _router


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
