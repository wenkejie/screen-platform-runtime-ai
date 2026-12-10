import type { WidgetInstanceConfig } from "@screen-platform/protocol";

export interface WidgetCatalogEntry {
  readonly type: WidgetInstanceConfig["type"];
  readonly name: string;
  readonly description: string;
  readonly requiresDataSource: boolean;
}

export function listWidgetCatalog(): readonly WidgetCatalogEntry[] {
  return [
    {
      type: "builtin.text",
      name: "文本",
      description: "标题或说明。props.content 为文本，props.align 可选 left、center、right。不绑定数据源。",
      requiresDataSource: false
    },
    {
      type: "metric.kpi",
      name: "指标",
      description: "一组指标卡。数据为对象数组，props 使用 labelField、valueField 和可选 unitField。",
      requiresDataSource: true
    },
    {
      type: "chart.bar",
      name: "柱状图",
      description: "柱状图。props.chartType 为 bar，dataset 声明 xField、yField，可选 seriesField；可用 advancedOptions 做受控 ECharts 样式覆盖。",
      requiresDataSource: true
    },
    {
      type: "chart.line",
      name: "折线图",
      description: "折线图。props.chartType 为 line，dataset 与柱状图相同；可用 advancedOptions 做受控 ECharts 样式覆盖。",
      requiresDataSource: true
    },
    {
      type: "chart.pie",
      name: "饼图",
      description: "饼图。props.chartType 为 pie，dataset 的 xField 为名称、yField 为数值；可用 advancedOptions 做受控 ECharts 样式覆盖。",
      requiresDataSource: true
    },
    {
      type: "chart.map",
      name: "地图",
      description: "地图。props.chartType 为 map，props.map 为已注册地图名（内置 china / fengqiao），dataset 的 xField 为区域名、yField 为数值；可用 roam 与 advancedOptions（visualMap 等）。",
      requiresDataSource: true
    },
    {
      type: "table.basic",
      name: "表格",
      description: "表格。props.columns 是 { field, title } 列定义，数据为对象数组。",
      requiresDataSource: true
    }
  ];
}
