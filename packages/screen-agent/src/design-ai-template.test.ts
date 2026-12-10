import { describe, expect, it } from "vitest";
import { createDesignTemplateWithAi, DESIGN_IMAGE_IMPORT_SKILL_BRIEF } from "./design-ai-template";
import type { DesignRaster } from "./design-layout";
import type { ChatMessage } from "./deepseek-chart-edit";

function solidRaster(width: number, height: number, rgb: [number, number, number]): DesignRaster {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    rgba[o] = rgb[0];
    rgba[o + 1] = rgb[1];
    rgba[o + 2] = rgb[2];
    rgba[o + 3] = 255;
  }
  return { width, height, rgba };
}

describe("createDesignTemplateWithAi", () => {
  it("falls back to heuristic without chat", async () => {
    const result = await createDesignTemplateWithAi(solidRaster(800, 450, [7, 17, 31]), "运营大屏");
    expect(result.source).toBe("heuristic");
    expect(result.config.widgets.length).toBeGreaterThan(0);
    expect(result.config.metadata?.design?.assetId).toBe("运营大屏");
  });

  it("uses AI reply when chat returns valid ScreenConfig", async () => {
    let captured: readonly ChatMessage[] = [];
    const chat = async (messages: readonly ChatMessage[]): Promise<string> => {
      captured = messages;
      return JSON.stringify({
        schemaVersion: "1.0.0",
        id: "ai-design-board",
        name: "AI 设计大屏",
        viewport: { width: 1920, height: 1080, scaleMode: "fit" },
        theme: {
          id: "default-dark",
          tokens: {
            "color.background": "#07111f",
            "color.text": "#e8f4ff",
            "color.accent": "#38bdf8",
            "color.panel": "#0d1b2e"
          }
        },
        dataSources: [
          {
            id: "kpi",
            type: "static",
            options: { data: [{ label: "访问量", value: 1200, unit: "次" }] }
          }
        ],
        widgets: [
          {
            id: "title",
            type: "builtin.text",
            layout: { x: 40, y: 30, width: 800, height: 60, zIndex: 1 },
            props: { content: "AI 设计大屏", align: "left" }
          },
          {
            id: "kpi-1",
            type: "metric.kpi",
            layout: { x: 40, y: 120, width: 600, height: 140, zIndex: 1 },
            props: { labelField: "label", valueField: "value", unitField: "unit" },
            dataSourceRef: "kpi"
          }
        ],
        interactions: []
      });
    };

    const result = await createDesignTemplateWithAi(solidRaster(960, 540, [10, 20, 40]), "board", {
      chat,
      fileName: "board.png"
    });
    expect(result.source).toBe("deepseek");
    expect(result.config.id).toBe("ai-design-board");
    expect(result.config.metadata?.design).toEqual({
      assetId: "board",
      width: 960,
      height: 540
    });
    expect(result.note).toContain("frontend-dashboard-skills");
    const system = captured.find((message) => message.role === "system")?.content ?? "";
    const user = captured.find((message) => message.role === "user")?.content ?? "";
    expect(system).toContain(DESIGN_IMAGE_IMPORT_SKILL_BRIEF);
    expect(user).toContain("screenshot-analysis");
  });
});
