from __future__ import annotations

import json
from typing import Any


def emit_mock_ts(schema: dict[str, Any]) -> str:
    sources = schema.get("data_sources") or []
    series_map: dict[str, list[dict[str, Any]]] = {}
    kpi_map: dict[str, str] = {}

    for src in sources:
        sid = str(src.get("id", "mock"))
        # Explicit mock placeholders — not real business metrics.
        series_map[sid] = [
            {"x": "01", "y": 10},
            {"x": "02", "y": 14},
            {"x": "03", "y": 12},
            {"x": "04", "y": 18},
            {"x": "05", "y": 16},
            {"x": "06", "y": 20},
        ]
        kpi_map[sid] = "—"

    return f"""/** Auto-generated mock data (type=mock). Not real business data. */
const seriesMap: Record<string, Array<{{ x: string; y: number }}>> = {json.dumps(series_map, ensure_ascii=False, indent=2)};

const kpiMap: Record<string, string> = {json.dumps(kpi_map, ensure_ascii=False, indent=2)};

export function getMockSeries(sourceId: string): Array<{{ x: string; y: number }}> {{
  return seriesMap[sourceId] ?? seriesMap[Object.keys(seriesMap)[0] ?? ""] ?? [];
}}

export function getMockKpi(sourceId: string): string {{
  return kpiMap[sourceId] ?? "—";
}}
"""


def emit_screen_meta_ts(schema: dict[str, Any]) -> str:
    project = schema.get("project") or {}
    canvas = schema.get("canvas") or {}
    payload = {
        "project": {
            "name": project.get("name", "Generated Dashboard"),
            "source_mode": project.get("source_mode", "text"),
        },
        "canvas": {
            "width": canvas.get("width", 1920),
            "height": canvas.get("height", 1080),
        },
    }
    return (
        "export const screenMeta = "
        + json.dumps(payload, ensure_ascii=False, indent=2)
        + " as const;\n"
    )
