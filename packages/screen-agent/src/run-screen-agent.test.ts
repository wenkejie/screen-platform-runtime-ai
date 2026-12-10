import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { listWidgetCatalog } from "./catalog";
import { runScreenAgent, validateScreenConfigTool } from "./run";
import { createSampleOperationsScreen, SAMPLE_BRIEF } from "./sample";

describe("screen agent", () => {
  it("returns the fixed sample without a chat adapter", async () => {
    const result = await runScreenAgent(SAMPLE_BRIEF);

    expect(result.source).toBe("sample");
    expect(result.note).toContain("未调用模型");
    expect(result.config.widgets.map((widget) => widget.type)).toEqual([
      "builtin.text",
      "metric.kpi",
      "chart.bar",
      "table.basic"
    ]);
    expect(loadScreenConfig(result.config).ok).toBe(true);
  });

  it("applies a DeepSeek ScreenConfig when chat returns valid JSON", async () => {
    const sample = createSampleOperationsScreen();
    const result = await runScreenAgent("生成运营大屏", {
      chat: async () => JSON.stringify({
        ...sample,
        name: "AI 运营总览"
      })
    });

    expect(result.source).toBe("deepseek");
    expect(result.config.name).toBe("AI 运营总览");
    expect(result.note).toContain("DeepSeek");
    expect(loadScreenConfig(result.config).ok).toBe(true);
  });

  it("normalizes missing id/name/theme from the model reply", async () => {
    const sample = createSampleOperationsScreen();
    const { id: _id, name: _name, theme: _theme, ...rest } = sample;
    const result = await runScreenAgent("运营监管大屏", {
      chat: async () => JSON.stringify(rest)
    });

    expect(result.source).toBe("deepseek");
    expect(result.config.name).toBe("运营监管大屏");
    expect(result.config.theme.id).toBe("default-dark");
  });

  it("falls back to sample when chat returns irreparable config", async () => {
    const result = await runScreenAgent(SAMPLE_BRIEF, {
      chat: async () => JSON.stringify({ schemaVersion: "1.0.0", id: "bad" })
    });

    expect(result.source).toBe("sample");
    expect(result.note).toContain("未通过校验");
    expect(result.config).toEqual(createSampleOperationsScreen());
  });

  it("matches the sample screen checked in under mock/screens", () => {
    const file: unknown = JSON.parse(
      readFileSync(new URL("../../../mock/screens/operations-overview.json", import.meta.url), "utf8")
    );
    const sample = createSampleOperationsScreen();
    expect(file).toMatchObject({
      id: sample.id,
      schemaVersion: sample.schemaVersion
    });
  });

  it("lists the builtin widgets", () => {
    expect(listWidgetCatalog().map((entry) => entry.type)).toEqual([
      "builtin.text",
      "metric.kpi",
      "chart.bar",
      "chart.line",
      "chart.pie",
      "chart.map",
      "table.basic"
    ]);
  });

  it("reports a broken data source reference without repairing the config", () => {
    const config = createSampleOperationsScreen();
    const result = validateScreenConfigTool({
      ...config,
      widgets: config.widgets.map((widget) =>
        widget.type === "metric.kpi"
          ? { ...widget, dataSourceRef: "missing-source" }
          : widget
      )
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }

    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: "DATASOURCE_REF_MISSING",
        path: "widgets[1].dataSourceRef"
      })
    );
    expect("config" in result).toBe(false);
  });
});
