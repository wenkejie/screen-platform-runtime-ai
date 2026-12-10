import { describe, expect, it } from "vitest";
import { createSampleOperationsScreen } from "./sample";
import { buildChartEditMessagesWithRole } from "./deepseek-chart-edit";
import { detectWidgetEditRole, suggestEditRoleForWidget } from "./edit-roles";

describe("detectWidgetEditRole", () => {
  const sample = createSampleOperationsScreen();
  const chart = sample.widgets.find((widget) => widget.id === "region-chart");
  const kpi = sample.widgets.find((widget) => widget.type === "metric.kpi");
  const title = sample.widgets.find((widget) => widget.id === "title");

  it("routes style instructions to style role", () => {
    expect(chart).toBeDefined();
    if (chart === undefined) {
      return;
    }
    expect(detectWidgetEditRole(chart, "标题居中显示，字号大一点").id).toBe("style");
  });

  it("routes chart visual instructions to chart-visual role", () => {
    expect(chart).toBeDefined();
    if (chart === undefined) {
      return;
    }
    expect(detectWidgetEditRole(chart, "显示图例并突出标签").id).toBe("chart-visual");
  });

  it("routes chart type switch to chart-type role", () => {
    expect(chart).toBeDefined();
    if (chart === undefined) {
      return;
    }
    expect(detectWidgetEditRole(chart, "改成折线图").id).toBe("chart-type");
  });

  it("routes kpi style to kpi role", () => {
    expect(kpi).toBeDefined();
    if (kpi === undefined) {
      return;
    }
    expect(detectWidgetEditRole(kpi, "指标卡被裁切了，加高一点").id).toBe("kpi");
  });

  it("routes text content edits to content role", () => {
    expect(title).toBeDefined();
    if (title === undefined) {
      return;
    }
    expect(detectWidgetEditRole(title, "把文案改成运营总览看板").id).toBe("content");
  });

  it("suggests role by widget type for manual picker defaults", () => {
    expect(chart).toBeDefined();
    expect(kpi).toBeDefined();
    expect(title).toBeDefined();
    if (chart === undefined || kpi === undefined || title === undefined) {
      return;
    }
    expect(suggestEditRoleForWidget(chart).id).toBe("chart-visual");
    expect(suggestEditRoleForWidget(kpi).id).toBe("kpi");
    expect(suggestEditRoleForWidget(title).id).toBe("style");
  });
});

describe("buildChartEditMessagesWithRole", () => {
  it("embeds the selected role into system prompt", () => {
    const sample = createSampleOperationsScreen();
    const chart = sample.widgets.find((widget) => widget.id === "region-chart");
    expect(chart).toBeDefined();
    if (chart === undefined) {
      return;
    }

    const built = buildChartEditMessagesWithRole(chart, "显示图例，配色更醒目");
    expect(built.editRole.id).toBe("chart-visual");
    expect(built.messages[0]?.content).toContain("图表展示效果");
    expect(built.messages[0]?.content).toContain("advancedOptions");
    expect(built.messages[1]?.content).toContain("编辑角色：图表展示效果");
  });

  it("uses style role prompt for text centering", () => {
    const sample = createSampleOperationsScreen();
    const title = sample.widgets.find((widget) => widget.id === "title");
    expect(title).toBeDefined();
    if (title === undefined) {
      return;
    }

    const built = buildChartEditMessagesWithRole(title, "标题需要居中显示");
    expect(built.editRole.id).toBe("style");
    expect(built.messages[0]?.content).toContain("样式修改");
    expect(built.messages[0]?.content).toContain("align");
  });
});
