import { describe, expect, it } from "vitest";
import { createMinimalTextScreen } from "../../protocol/src/examples";
import { loadScreenConfig } from "./load-screen";
import { WidgetRegistry } from "./registry";

describe("loadScreenConfig", () => {
  it("loads the minimal screen", () => {
    expect(loadScreenConfig(createMinimalTextScreen()).ok).toBe(true);
  });

  it("reports a duplicate widget id", () => {
    const screen = createMinimalTextScreen();
    const widget = screen.widgets[0];
    const result = loadScreenConfig({
      ...screen,
      widgets: [widget, { ...widget }]
    });

    expect(result).toMatchObject({
      ok: false,
      diagnostics: [
        {
          code: "DUPLICATE_ID",
          path: "widgets[1].id",
          message: '标识 "title" 与 widgets[0].id 重复'
        }
      ]
    });
  });

  it("reports a missing data source and does not return a config", () => {
    const screen = createMinimalTextScreen();
    const result = loadScreenConfig({
      ...screen,
      widgets: [
        ...screen.widgets,
        {
          id: "kpi",
          type: "metric.kpi",
          layout: { x: 0, y: 100, width: 400, height: 120, zIndex: 1 },
          props: { labelField: "label", valueField: "value" },
          dataSourceRef: "missing-source"
        }
      ]
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }

    expect(result.diagnostics).toContainEqual({
      code: "DATASOURCE_REF_MISSING",
      path: "widgets[1].dataSourceRef",
      message: '数据源 "missing-source" 不存在'
    });
    expect("config" in result).toBe(false);
  });

  it("reports a widget type that is not registered", () => {
    const result = loadScreenConfig(createMinimalTextScreen(), {
      widgets: new WidgetRegistry()
    });

    expect(result).toMatchObject({
      ok: false,
      diagnostics: [
        expect.objectContaining({
          code: "WIDGET_TYPE_UNKNOWN",
          path: "widgets[0].type"
        })
      ]
    });
  });
});
