import { describe, expect, it } from "vitest";
import { createMinimalTextScreen } from "./examples";
import { parseScreenConfig } from "./screen-config";

describe("parseScreenConfig", () => {
  it("accepts the minimal text screen", () => {
    expect(parseScreenConfig(createMinimalTextScreen()).ok).toBe(true);
  });

  it("accepts a screen when metadata is omitted", () => {
    const { metadata: _metadata, ...input } = createMinimalTextScreen();
    const result = parseScreenConfig(input);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.metadata).toEqual({});
    }
  });

  it("keeps a design reference without requiring an image", () => {
    const result = parseScreenConfig({
      ...createMinimalTextScreen(),
      metadata: {
        design: {
          assetId: "draft-1",
          width: 1920,
          height: 1080
        }
      }
    });

    expect(result.ok).toBe(true);
  });

  it("rejects an unsupported schema version", () => {
    const result = parseScreenConfig({
      ...createMinimalTextScreen(),
      schemaVersion: "0.9.0"
    });

    expect(result).toMatchObject({
      ok: false,
      diagnostics: [
        expect.objectContaining({
          code: "SCHEMA_VERSION_UNSUPPORTED",
          path: "schemaVersion"
        })
      ]
    });
  });

  it("rejects a non-positive viewport size", () => {
    const screen = createMinimalTextScreen();
    const result = parseScreenConfig({
      ...screen,
      viewport: { ...screen.viewport, width: 0 }
    });

    expect(result).toMatchObject({
      ok: false,
      diagnostics: [
        expect.objectContaining({
          code: "SIZE_INVALID",
          path: "viewport.width"
        })
      ]
    });
  });

  it("rejects an unknown widget type", () => {
    const screen = createMinimalTextScreen();
    const widget = screen.widgets[0];
    const result = parseScreenConfig({
      ...screen,
      widgets: [{ ...widget, type: "chart.radar" }]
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

  it("accepts chart.map widgets", () => {
    const result = parseScreenConfig({
      schemaVersion: "1.0.0",
      id: "map-screen",
      name: "地图大屏",
      viewport: { width: 1920, height: 1080, scaleMode: "fit" },
      theme: { id: "default" },
      dataSources: [
        {
          id: "regions",
          type: "static",
          options: { data: [{ name: "北京市", value: 120 }, { name: "上海市", value: 98 }] }
        }
      ],
      widgets: [
        {
          id: "china-map",
          type: "chart.map",
          layout: { x: 0, y: 0, width: 800, height: 600, zIndex: 1 },
          props: {
            title: "全国业务量",
            chartType: "map",
            map: "china",
            dataset: { xField: "name", yField: "value" },
            roam: true
          },
          dataSourceRef: "regions"
        }
      ],
      interactions: []
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.widgets[0]?.type).toBe("chart.map");
    }
  });

  it("accepts chart advancedOptions as an escape hatch", () => {
    const result = parseScreenConfig({
      schemaVersion: "1.0.0",
      id: "chart-advanced",
      name: "图表微调",
      viewport: { width: 1920, height: 1080, scaleMode: "fit" },
      theme: { id: "default" },
      dataSources: [
        {
          id: "bars",
          type: "static",
          options: { data: [{ category: "A", value: 1 }] }
        }
      ],
      widgets: [
        {
          id: "chart-1",
          type: "chart.bar",
          layout: { x: 0, y: 0, width: 400, height: 300, zIndex: 1 },
          props: {
            chartType: "bar",
            dataset: { xField: "category", yField: "value" },
            advancedOptions: { legend: { show: true } }
          },
          dataSourceRef: "bars"
        }
      ],
      interactions: []
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      const chart = result.config.widgets[0];
      expect(chart?.type).toBe("chart.bar");
      if (chart?.type === "chart.bar") {
        expect(chart.props.advancedOptions).toEqual({ legend: { show: true } });
      }
    }
  });
});
