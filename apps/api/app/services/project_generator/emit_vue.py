from __future__ import annotations

import json
import re
from typing import Any


def _safe_ident(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_]", "_", value)
    if not cleaned or cleaned[0].isdigit():
        cleaned = f"c_{cleaned}"
    return cleaned


def _component_imports(components: list[dict[str, Any]]) -> tuple[str, list[str]]:
    imports: list[str] = [
        'import { computed } from "vue";',
        'import EChartHost from "../components/EChartHost.vue";',
        'import KpiCard from "../components/KpiCard.vue";',
        'import { screenMeta } from "../mock/screen-meta";',
        'import { getMockKpi, getMockSeries } from "../mock/data";',
    ]
    used = {"EChartHost", "KpiCard"}
    return "\n".join(imports), sorted(used)


def emit_screen_vue(schema: dict[str, Any]) -> str:
    components = schema.get("components") or []
    canvas = schema.get("canvas") or {}
    width = int(canvas.get("width") or 1920)
    height = int(canvas.get("height") or 1080)
    header_h = int((schema.get("layout") or {}).get("header_height") or 72)

    imports, _ = _component_imports(components)

    option_blocks: list[str] = []
    template_nodes: list[str] = []

    for comp in components:
        cid = str(comp.get("id", "comp"))
        ident = _safe_ident(cid)
        ctype = str(comp.get("type", "panel")).lower()
        rect = comp.get("rect") or {}
        x, y = int(rect.get("x", 0)), int(rect.get("y", 0))
        w, h = int(rect.get("width", 200)), int(rect.get("height", 120))
        title = str((comp.get("props") or {}).get("title") or comp.get("name") or cid)
        source_id = str(((comp.get("data") or {}).get("source_id")) or "mock")
        style = (
            f"left:{x}px;top:{y}px;width:{w}px;height:{h}px;"
        )

        if "line" in ctype or "chart" in ctype or "bar" in ctype:
            option_blocks.append(
                f"""const option_{ident} = computed(() => {{
  const series = getMockSeries({json.dumps(source_id)});
  return {{
    backgroundColor: "transparent",
    textStyle: {{ color: "#fff" }},
    grid: {{ containLabel: true, left: 16, right: 12, top: 36, bottom: 20 }},
    title: {{ text: {json.dumps(title, ensure_ascii=False)}, left: 8, top: 4, textStyle: {{ color: "#fff", fontSize: 14 }} }},
    xAxis: {{ type: "category", data: series.map((r) => r.x), axisLabel: {{ color: "#9cb8d0" }} }},
    yAxis: {{ type: "value", axisLabel: {{ color: "#9cb8d0" }}, splitLine: {{ lineStyle: {{ color: "rgba(148,163,184,0.2)" }} }} }},
    series: [{{ type: {"'bar'" if "bar" in ctype else "'line'"}, smooth: true, data: series.map((r) => r.y), itemStyle: {{ color: "#00CFFF" }} }}]
  }};
}});"""
            )
            template_nodes.append(
                f'    <div class="abs-panel" data-component-id="{cid}" style="{style}">'
                f'<EChartHost :option="option_{ident}" /></div>'
            )
        else:
            template_nodes.append(
                f'    <div class="abs-panel" data-component-id="{cid}" style="{style}">'
                f"<KpiCard title={json.dumps(title, ensure_ascii=False)} "
                f":value='getMockKpi({json.dumps(source_id)})' />"
                f"</div>"
            )

    if not template_nodes:
        template_nodes.append(
            '    <div class="abs-panel" style="left:40px;top:120px;width:360px;height:120px;">'
            '<KpiCard title="占位" value="—" /></div>'
        )

    script = f"""<script setup lang="ts">
{imports}

const title = computed(() => screenMeta.project.name);

{chr(10).join(option_blocks)}
</script>

<template>
  <div class="screen-root" style="width:{width}px;height:{height}px;">
    <header class="header" style="height:{header_h}px;">{{{{ title }}}}</header>
{chr(10).join(template_nodes)}
  </div>
</template>

<style scoped>
.screen-root {{
  position: relative;
  overflow: hidden;
}}
.header {{
  display: grid;
  place-items: center;
  font-size: 28px;
  letter-spacing: 0.08em;
  color: var(--screen-text-primary);
  text-shadow: 0 0 12px rgba(22, 185, 232, 0.45);
}}
.abs-panel {{
  position: absolute;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
}}
</style>
"""
    return script
