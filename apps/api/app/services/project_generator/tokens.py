from __future__ import annotations

from typing import Any


_COLOR_MAP = {
    "primary": "--screen-primary",
    "background": "--screen-bg",
    "panel": "--screen-panel",
    "text_primary": "--screen-text-primary",
    "text_secondary": "--screen-text-secondary",
    "border": "--screen-border",
    "secondary": "--screen-secondary",
}


def colors_to_css(design: dict[str, Any]) -> str:
    colors = design.get("colors") or {}
    lines = [":root {"]
    for key, css_var in _COLOR_MAP.items():
        if key in colors:
            lines.append(f"  {css_var}: {colors[key]};")
    # defaults if missing
    defaults = {
        "--screen-bg": colors.get("background", "#06152b"),
        "--screen-primary": colors.get("primary", "#16b9e8"),
        "--screen-panel": colors.get("panel", "#0a2342"),
        "--screen-text-primary": colors.get("text_primary", "#ffffff"),
        "--screen-text-secondary": colors.get("text_secondary", "#9cb8d0"),
        "--screen-border": colors.get("border", colors.get("secondary", "#145a88")),
    }
    existing = {line.split(":")[0].strip() for line in lines[1:]}
    for var, value in defaults.items():
        if var not in existing:
            lines.append(f"  {var}: {value};")
    lines.append("}")
    lines.append("")
    return "\n".join(lines)
