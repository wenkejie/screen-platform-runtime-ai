import { describe, expect, it } from "vitest";
import type { ScreenConfig } from "@screen-platform/protocol";
import {
  buildRegionInstructionContext,
  hitTestWidgets,
  normalizeDragRect,
  resolveCanvasPlacement,
  stageRectToCanvasRect,
  type RegionCaptureResult
} from "./region-capture";

function sampleWidgets(): ScreenConfig["widgets"] {
  return [
    {
      id: "title",
      type: "builtin.text",
      layout: { x: 40, y: 20, width: 400, height: 48, zIndex: 2 },
      props: { content: "标题", align: "left" }
    },
    {
      id: "map",
      type: "chart.map",
      layout: { x: 480, y: 120, width: 900, height: 800, zIndex: 1 },
      props: {
        chartType: "map",
        map: "china",
        dataset: { xField: "name", yField: "value" }
      },
      dataSourceRef: "map-ds"
    }
  ];
}

describe("region-capture", () => {
  it("normalizes drag rectangles", () => {
    expect(normalizeDragRect(100, 80, 40, 20)).toEqual({
      x: 40,
      y: 20,
      width: 60,
      height: 60
    });
  });

  it("maps stage drag to canvas coordinates with fit placement", () => {
    const placement = resolveCanvasPlacement(
      { width: 1920, height: 1080, scaleMode: "fit" },
      960,
      540
    );
    expect(placement.scaleX).toBeCloseTo(0.5, 5);
    const canvasRect = stageRectToCanvasRect(
      { x: placement.x + 240, y: placement.y + 60, width: 450, height: 400 },
      placement,
      { width: 1920, height: 1080 }
    );
    expect(canvasRect.x).toBe(480);
    expect(canvasRect.y).toBe(120);
    expect(canvasRect.width).toBe(900);
    expect(canvasRect.height).toBe(800);
  });

  it("hit-tests widgets by overlap and prefers larger coverage", () => {
    const hits = hitTestWidgets(sampleWidgets(), {
      x: 500,
      y: 140,
      width: 200,
      height: 160
    });
    expect(hits[0]?.id).toBe("map");
    expect(hits.some((item) => item.id === "title")).toBe(false);
  });

  it("builds instruction context with primary widget", () => {
    const hits = hitTestWidgets(sampleWidgets(), {
      x: 500,
      y: 140,
      width: 200,
      height: 160
    });
    const result: RegionCaptureResult = {
      canvasRect: { x: 500, y: 140, width: 200, height: 160 },
      imageDataUrl: "data:image/png;base64,xx",
      hits,
      primaryWidgetId: hits[0]?.id ?? null,
      note: "ok"
    };
    const text = buildRegionInstructionContext(result);
    expect(text).toContain("主命中模块：map");
    expect(text).toContain("canvas 坐标");
  });
});
