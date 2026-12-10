import { describe, expect, it } from "vitest";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { normalizeGeneratedScreen } from "./normalize-generated-screen";
import { createSampleOperationsScreen } from "./sample";

describe("normalizeGeneratedScreen", () => {
  it("fills missing id, name and theme before validation", () => {
    const sample = createSampleOperationsScreen();
    const { id: _id, name: _name, theme: _theme, ...rest } = sample;
    const normalized = normalizeGeneratedScreen(rest, "海关监管大屏");
    const checked = loadScreenConfig(normalized);

    expect(checked.ok).toBe(true);
    if (!checked.ok) {
      return;
    }
    expect(checked.config.name).toBe("海关监管大屏");
    expect(checked.config.id.length).toBeGreaterThan(0);
    expect(checked.config.theme.id).toBe("default-dark");
  });

  it("converts a string theme into a theme object", () => {
    const sample = createSampleOperationsScreen();
    const normalized = normalizeGeneratedScreen(
      { ...sample, id: "", name: "", theme: "dark" },
      "测试大屏"
    );
    const checked = loadScreenConfig(normalized);

    expect(checked.ok).toBe(true);
    if (!checked.ok) {
      return;
    }
    expect(checked.config.theme.id).toBe("dark");
    expect(checked.config.name).toBe("测试大屏");
  });

  it("drops incomplete metadata.design instead of failing validation", () => {
    const sample = createSampleOperationsScreen();
    const normalized = normalizeGeneratedScreen(
      {
        ...sample,
        metadata: {
          description: "demo",
          design: { width: 1920 }
        }
      },
      "设计残留大屏"
    );
    const checked = loadScreenConfig(normalized);

    expect(checked.ok).toBe(true);
    if (!checked.ok) {
      return;
    }
    expect(checked.config.metadata.design).toBeUndefined();
  });

  it("keeps a complete metadata.design", () => {
    const sample = createSampleOperationsScreen();
    const normalized = normalizeGeneratedScreen(
      {
        ...sample,
        metadata: {
          design: { assetId: "board-a", width: 1920, height: 1080 }
        }
      },
      "完整设计大屏"
    );
    const checked = loadScreenConfig(normalized);

    expect(checked.ok).toBe(true);
    if (!checked.ok) {
      return;
    }
    expect(checked.config.metadata.design).toEqual({
      assetId: "board-a",
      width: 1920,
      height: 1080
    });
  });

  it("repairs missing zIndex and string layout numbers", () => {
    const sample = createSampleOperationsScreen();
    const brokenWidgets = [
      {
        id: "title",
        type: "builtin.text",
        layout: { x: "40", y: "24", w: "800", h: "72" },
        props: { content: "标题" }
      },
      {
        id: "kpi",
        type: "metric.kpi",
        layout: { x: 40, y: 120, width: 600, height: 140 },
        props: { labelField: "label", valueField: "value" },
        dataSourceRef: "kpi-metrics"
      }
    ];
    const normalized = normalizeGeneratedScreen(
      {
        ...sample,
        widgets: brokenWidgets
      },
      "布局修复大屏"
    );
    const checked = loadScreenConfig(normalized);
    expect(checked.ok).toBe(true);
    if (!checked.ok) {
      return;
    }
    expect(checked.config.widgets[0]?.layout).toEqual({
      x: 40,
      y: 24,
      width: 800,
      height: 72,
      zIndex: 1
    });
    expect(checked.config.widgets[1]?.layout.zIndex).toBe(1);
  });
});
