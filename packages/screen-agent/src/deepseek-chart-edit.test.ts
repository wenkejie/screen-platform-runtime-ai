import { describe, expect, it } from "vitest";
import { parseChartEditReply } from "./deepseek-chart-edit";

describe("parseChartEditReply", () => {
  it("accepts chart.map patches with map id", () => {
    const raw = JSON.stringify({
      action: "update_widget",
      widgetId: "village-map-chart",
      patch: {
        type: "chart.map",
        props: {
          title: "各村今日呼入",
          chartType: "map",
          map: "fengqiao",
          roam: true
        }
      },
      summary: "改为枫桥镇地图"
    });

    const result = parseChartEditReply(raw, "village-map-chart");
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.patch.type).toBe("chart.map");
      expect(result.patch.props?.map).toBe("fengqiao");
      expect(result.patch.props?.chartType).toBe("map");
    }
  });

  it("defaults map to china when chart.map omits map", () => {
    const raw = JSON.stringify({
      action: "update_widget",
      widgetId: "region-chart",
      patch: { type: "chart.map", props: { chartType: "map" } },
      summary: "改成地图"
    });

    const result = parseChartEditReply(raw, "region-chart");
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.patch.props?.map).toBe("china");
    }
  });

  it("rejects unknown chart types with the type name", () => {
    const raw = JSON.stringify({
      action: "update_widget",
      widgetId: "village-map-chart",
      patch: { type: "chart.radar" },
      summary: "改成雷达图"
    });

    const result = parseChartEditReply(raw, "village-map-chart");
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toContain("chart.radar");
    }
  });

  it("accepts layout and kpi variant style patches", () => {
    const raw = JSON.stringify({
      action: "update_widget",
      widgetId: "kpi-board",
      patch: {
        layout: { height: 140, width: 1600 },
        props: { variant: "hero" }
      },
      summary: "加高并改 hero"
    });

    const result = parseChartEditReply(raw, "kpi-board");
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.patch.layout).toEqual({ height: 140, width: 1600 });
      expect(result.patch.props?.variant).toBe("hero");
    }
  });

  it("rejects empty patches", () => {
    const raw = JSON.stringify({
      action: "update_widget",
      widgetId: "kpi-board",
      patch: {},
      summary: "没改"
    });

    const result = parseChartEditReply(raw, "kpi-board");
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toContain("为空");
    }
  });
});
