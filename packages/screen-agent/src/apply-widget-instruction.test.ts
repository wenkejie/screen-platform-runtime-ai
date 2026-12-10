import { describe, expect, it } from "vitest";
import { applyWidgetInstruction } from "./apply-widget-instruction";
import { createSampleOperationsScreen } from "./sample";

describe("applyWidgetInstruction", () => {
  it("changes only the selected chart to a line chart", async () => {
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "region-chart", "改成折线图");

    expect(result.changed).toBe(true);
    const chart = result.config?.widgets.find((widget) => widget.id === "region-chart");
    expect(chart?.type).toBe("chart.line");
    if (chart?.type === "chart.line") {
      expect(chart.props.chartType).toBe("line");
      expect(chart.layout).toEqual(source.widgets.find((widget) => widget.id === "region-chart")?.layout);
    }
    expect(result.config?.widgets.filter((widget) => widget.id !== "region-chart")).toEqual(
      source.widgets.filter((widget) => widget.id !== "region-chart")
    );
  });

  it("changes the selected chart to a pie chart", async () => {
    const result = await applyWidgetInstruction(createSampleOperationsScreen(), "region-chart", "改成饼图");
    const chart = result.config?.widgets.find((widget) => widget.id === "region-chart");
    expect(chart?.type).toBe("chart.pie");
  });

  it("keeps the config when the instruction is unknown and chat is absent", async () => {
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "region-chart", "做得更炫一点");

    expect(result.changed).toBe(false);
    expect(result.config).toEqual(source);
    expect(result.note).toContain("没有识别出本地指令");
  });

  it("converts the selected chart to a map widget", async () => {
    const result = await applyWidgetInstruction(createSampleOperationsScreen(), "region-chart", "改成地图");
    const chart = result.config?.widgets.find((widget) => widget.id === "region-chart");
    expect(result.changed).toBe(true);
    expect(chart?.type).toBe("chart.map");
    if (chart?.type === "chart.map") {
      expect(chart.props.chartType).toBe("map");
      expect(chart.props.map).toBe("china");
    }
  });

  it("refuses to turn a text widget into a chart", async () => {
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "title", "改成折线图");

    expect(result.changed).toBe(false);
    expect(result.config).toEqual(source);
    expect(result.note).toContain("文本模块没有数据");
  });

  it("turns the selected chart into a table with the mapped columns", async () => {
    const result = await applyWidgetInstruction(createSampleOperationsScreen(), "region-chart", "改成表格");
    const table = result.config?.widgets.find((widget) => widget.id === "region-chart");

    expect(table?.type).toBe("table.basic");
    if (table?.type === "table.basic") {
      expect(table.props.columns).toEqual([
        { field: "category", title: "category" },
        { field: "value", title: "value" }
      ]);
      expect(table.dataSourceRef).toBe("region-bars");
    }
  });

  it("merges ECharts JSON into advancedOptions", async () => {
    const result = await applyWidgetInstruction(
      createSampleOperationsScreen(),
      "region-chart",
      JSON.stringify({ legend: { show: true }, series: [{ itemStyle: { borderRadius: [8, 8, 0, 0] } }] })
    );

    expect(result.changed).toBe(true);
    const chart = result.config?.widgets.find((widget) => widget.id === "region-chart");
    expect(chart?.type).toBe("chart.bar");
    if (chart?.type === "chart.bar") {
      expect(chart.props.advancedOptions).toEqual({
        legend: { show: true },
        series: [{ itemStyle: { borderRadius: [8, 8, 0, 0] } }]
      });
    }
  });

  it("applies a DeepSeek patch through the chat adapter", async () => {
    const result = await applyWidgetInstruction(
      createSampleOperationsScreen(),
      "region-chart",
      "显示图例，并把标题改成区域趋势",
      {
        chat: async () => JSON.stringify({
          action: "update_widget",
          widgetId: "region-chart",
          patch: {
            props: {
              title: "区域趋势",
              advancedOptions: { legend: { show: true } }
            }
          },
          summary: "已加图例并改标题"
        })
      }
    );

    expect(result.changed).toBe(true);
    expect(result.note).toBe("已加图例并改标题");
    const chart = result.config?.widgets.find((widget) => widget.id === "region-chart");
    if (chart?.type === "chart.bar") {
      expect(chart.props.title).toBe("区域趋势");
      expect(chart.props.advancedOptions).toEqual({ legend: { show: true } });
    }
  });

  it("honors manually selected editRoleId in chat messages", async () => {
    let systemPrompt = "";
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "title", "改好看一点", {
      editRoleId: "style",
      chat: async (messages) => {
        systemPrompt = messages.find((message) => message.role === "system")?.content ?? "";
        return JSON.stringify({
          action: "update_widget",
          widgetId: "title",
          patch: { props: { align: "center", size: "xl" } },
          summary: "标题居中加大"
        });
      }
    });

    expect(systemPrompt).toContain("样式修改");
    expect(result.editRole?.id).toBe("style");
    expect(result.changed).toBe(true);
  });

  it("rejects a chat patch that targets another widget", async () => {
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "region-chart", "改一下", {
      chat: async () => JSON.stringify({
        action: "update_widget",
        widgetId: "kpi-board",
        patch: { props: { title: "被劫持" } },
        summary: "越权"
      })
    });

    expect(result.changed).toBe(false);
    expect(result.config).toEqual(source);
    expect(result.note).toContain("其他模块");
  });

  it("applies KPI layout and variant style patches from chat", async () => {
    const source = createSampleOperationsScreen();
    const kpi = source.widgets.find((widget) => widget.type === "metric.kpi");
    expect(kpi).toBeDefined();
    if (kpi === undefined) {
      return;
    }

    const result = await applyWidgetInstruction(source, kpi.id, "指标卡被裁切了，加高一点", {
      chat: async () => JSON.stringify({
        action: "update_widget",
        widgetId: kpi.id,
        patch: {
          layout: { height: kpi.layout.height + 40 },
          props: { variant: "default" }
        },
        summary: "加高指标卡避免裁切"
      })
    });

    expect(result.changed).toBe(true);
    const next = result.config?.widgets.find((widget) => widget.id === kpi.id);
    expect(next?.type).toBe("metric.kpi");
    if (next?.type === "metric.kpi") {
      expect(next.layout.height).toBe(kpi.layout.height + 40);
      expect(next.props.variant).toBe("default");
    }
  });

  it("keeps KPI layout change when model wrongly returns chart advancedOptions", async () => {
    const source = createSampleOperationsScreen();
    const kpi = source.widgets.find((widget) => widget.type === "metric.kpi");
    expect(kpi).toBeDefined();
    if (kpi === undefined) {
      return;
    }

    const result = await applyWidgetInstruction(source, kpi.id, "修复样式裁切", {
      chat: async () => JSON.stringify({
        action: "update_widget",
        widgetId: kpi.id,
        patch: {
          layout: { height: 200 },
          props: { advancedOptions: { grid: { top: 20 } } }
        },
        summary: "加高并尝试改 grid"
      })
    });

    expect(result.changed).toBe(true);
    const next = result.config?.widgets.find((widget) => widget.id === kpi.id);
    expect(next?.layout.height).toBe(200);
  });

  it("rejects chart-only style patches on KPI without layout", async () => {
    const source = createSampleOperationsScreen();
    const kpi = source.widgets.find((widget) => widget.type === "metric.kpi");
    expect(kpi).toBeDefined();
    if (kpi === undefined) {
      return;
    }

    const result = await applyWidgetInstruction(source, kpi.id, "改样式", {
      chat: async () => JSON.stringify({
        action: "update_widget",
        widgetId: kpi.id,
        patch: { props: { advancedOptions: { grid: { top: 10 }, series: [] } } },
        summary: "改了图表样式"
      })
    });

    expect(result.changed).toBe(false);
    expect(result.note).toContain("指标卡不支持");
  });

  it("applies text size/tone style patches from chat", async () => {
    const source = createSampleOperationsScreen();
    const result = await applyWidgetInstruction(source, "title", "主标题再大一点", {
      chat: async () => JSON.stringify({
        action: "update_widget",
        widgetId: "title",
        patch: { props: { size: "xl", tone: "title" } },
        summary: "加大主标题"
      })
    });

    expect(result.changed).toBe(true);
    const text = result.config?.widgets.find((widget) => widget.id === "title");
    expect(text?.type).toBe("builtin.text");
    if (text?.type === "builtin.text") {
      expect(text.props.size).toBe("xl");
      expect(text.props.tone).toBe("title");
    }
  });
});
