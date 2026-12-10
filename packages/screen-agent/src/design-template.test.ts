import { describe, expect, it } from "vitest";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { createTemplateFromDesign } from "./design-template";
import type { DesignRaster } from "./design-layout";

describe("createTemplateFromDesign", () => {
  it("turns detected panels into a valid screen template", () => {
    const raster = paintDashboard();
    const result = createTemplateFromDesign(raster, "运营设计稿");

    expect(result.detected).toBe(true);
    expect(result.config.metadata.design).toEqual({
      assetId: "运营设计稿",
      width: raster.width,
      height: raster.height
    });
    expect(result.config.widgets.map((widget) => widget.type)).toEqual([
      "builtin.text",
      "metric.kpi",
      "chart.bar",
      "table.basic"
    ]);

    const title = result.config.widgets[0];
    const chart = result.config.widgets[2];
    const table = result.config.widgets[3];
    expect(title?.layout.y).toBeLessThan(result.config.viewport.height * 0.2);
    expect(chart !== undefined && table !== undefined && chart.layout.x < table.layout.x).toBe(true);
    expect(loadScreenConfig(result.config).ok).toBe(true);
  });

  it("uses a default layout when the image has no panels", () => {
    const width = 200;
    const height = 120;
    const raster: DesignRaster = {
      width,
      height,
      rgba: new Uint8ClampedArray(width * height * 4).fill(8)
    };
    const result = createTemplateFromDesign(raster, "");

    expect(result.detected).toBe(false);
    expect(result.config.id).toBe("design-import");
    expect(result.config.widgets).toHaveLength(4);
    expect(loadScreenConfig(result.config).ok).toBe(true);
  });
});

function paintDashboard(): DesignRaster {
  const width = 320;
  const height = 180;
  const rgba = new Uint8ClampedArray(width * height * 4);
  fill(rgba, width, 0, 0, width, height, [7, 17, 31]);
  fill(rgba, width, 8, 6, 304, 18, [18, 48, 74]);
  for (let index = 0; index < 4; index += 1) {
    fill(rgba, width, 8 + index * 78, 32, 70, 36, [16, 58, 92]);
  }
  fill(rgba, width, 8, 76, 190, 96, [14, 72, 96]);
  fill(rgba, width, 206, 76, 106, 96, [22, 48, 78]);
  return { width, height, rgba };
}

function fill(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  x: number,
  y: number,
  width: number,
  height: number,
  color: readonly [number, number, number]
): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      const index = (row * imageWidth + column) * 4;
      rgba[index] = color[0];
      rgba[index + 1] = color[1];
      rgba[index + 2] = color[2];
      rgba[index + 3] = 255;
    }
  }
}
