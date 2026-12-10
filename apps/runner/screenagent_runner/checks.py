from __future__ import annotations

from typing import Any


OVERFLOW_SCRIPT = """
() => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const overflows = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 2) {
    overflows.push({
      kind: "document_horizontal",
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    });
  }
  if (doc.scrollHeight > doc.clientHeight + 2) {
    overflows.push({
      kind: "document_vertical",
      scrollHeight: doc.scrollHeight,
      clientHeight: doc.clientHeight,
    });
  }
  const nodes = Array.from(document.querySelectorAll("body *")).slice(0, 400);
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    if (rect.right > vw + 2 || rect.bottom > vh + 2 || rect.left < -2 || rect.top < -2) {
      const tag = el.tagName.toLowerCase();
      const id = el.id ? `#${el.id}` : "";
      const cls = el.className && typeof el.className === "string"
        ? "." + el.className.trim().split(/\\s+/).slice(0, 2).join(".")
        : "";
      overflows.push({
        kind: "element_bounds",
        selector: `${tag}${id}${cls}`.slice(0, 120),
        rect: {
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          right: Math.round(rect.right),
          bottom: Math.round(rect.bottom),
        },
      });
      if (overflows.length > 40) break;
    }
  }
  return overflows;
}
"""


def collect_overflows(page: Any) -> list[dict[str, Any]]:
    """Run overflow checks on an open Playwright page."""
    result = page.evaluate(OVERFLOW_SCRIPT)
    return list(result or [])
