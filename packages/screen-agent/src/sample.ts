import { SCREEN_SCHEMA_VERSION, type ScreenConfig } from "@screen-platform/protocol";

export const SAMPLE_BRIEF = "1920x1080 运营大屏，顶部标题，四个指标，一个柱状图，一张表";

export function createSampleOperationsScreen(): ScreenConfig {
  return {
    schemaVersion: SCREEN_SCHEMA_VERSION,
    id: "operations-overview",
    name: "运营总览",
    viewport: {
      width: 1920,
      height: 1080,
      scaleMode: "fit"
    },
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
        id: "kpi-metrics",
        type: "static",
        name: "核心指标",
        options: {
          data: [
            { label: "今日访问", value: 12840, unit: "次" },
            { label: "活跃用户", value: 3260, unit: "人" },
            { label: "订单数", value: 864, unit: "单" },
            { label: "转化率", value: "6.8", unit: "%" }
          ]
        }
      },
      {
        id: "region-bars",
        type: "static",
        name: "区域订单",
        options: {
          data: [
            { category: "华东", value: 320 },
            { category: "华南", value: 280 },
            { category: "华北", value: 240 },
            { category: "西南", value: 160 },
            { category: "东北", value: 120 }
          ]
        }
      },
      {
        id: "region-table",
        type: "static",
        name: "区域明细",
        options: {
          data: [
            { region: "华东", orders: 320, amount: 86000 },
            { region: "华南", orders: 280, amount: 74000 },
            { region: "华北", orders: 240, amount: 61000 },
            { region: "西南", orders: 160, amount: 39000 },
            { region: "东北", orders: 120, amount: 28000 }
          ]
        }
      }
    ],
    widgets: [
      {
        id: "title",
        type: "builtin.text",
        name: "标题",
        layout: { x: 40, y: 24, width: 1840, height: 72, zIndex: 1 },
        props: { content: "运营总览", align: "left" }
      },
      {
        id: "kpi-board",
        type: "metric.kpi",
        name: "核心指标",
        layout: { x: 40, y: 120, width: 1840, height: 160, zIndex: 1 },
        props: { labelField: "label", valueField: "value", unitField: "unit" },
        dataSourceRef: "kpi-metrics"
      },
      {
        id: "region-chart",
        type: "chart.bar",
        name: "区域订单",
        layout: { x: 40, y: 312, width: 1100, height: 720, zIndex: 1 },
        props: {
          title: "区域订单",
          chartType: "bar",
          dataset: { xField: "category", yField: "value" }
        },
        dataSourceRef: "region-bars"
      },
      {
        id: "region-table-widget",
        type: "table.basic",
        name: "区域明细",
        layout: { x: 1160, y: 312, width: 720, height: 720, zIndex: 1 },
        props: {
          columns: [
            { field: "region", title: "区域" },
            { field: "orders", title: "订单" },
            { field: "amount", title: "金额" }
          ]
        },
        dataSourceRef: "region-table"
      }
    ],
    interactions: [],
    metadata: {
      createdBy: "screen-agent",
      description: "运营数据展示大屏样例",
      tags: ["operations", "sample"]
    }
  };
}
