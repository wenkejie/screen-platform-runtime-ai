import type { ChartWidgetConfig, WidgetInstanceConfig } from "@screen-platform/protocol";

/**
 * 模块对话编辑角色：按用户意图选用专用提示词，避免「万能图表编辑器」乱改字段。
 */
export type WidgetEditRoleId =
  | "style"
  | "chart-visual"
  | "chart-type"
  | "content"
  | "kpi"
  | "table"
  | "general";

export interface WidgetEditRole {
  readonly id: WidgetEditRoleId;
  readonly label: string;
  readonly description: string;
}

export const WIDGET_EDIT_ROLES: Readonly<Record<WidgetEditRoleId, WidgetEditRole>> = {
  style: {
    id: "style",
    label: "样式修改",
    description: "布局宽高位置、对齐、字号色调、裁切间距、面板视觉"
  },
  "chart-visual": {
    id: "chart-visual",
    label: "图表展示效果",
    description: "图例、配色、标签、网格、tooltip、系列视觉样式（advancedOptions）"
  },
  "chart-type": {
    id: "chart-type",
    label: "图表类型切换",
    description: "柱状/折线/饼图/地图等展示类型切换"
  },
  content: {
    id: "content",
    label: "文案内容",
    description: "标题、正文文案与语气"
  },
  kpi: {
    id: "kpi",
    label: "指标卡调整",
    description: "指标卡 variant、高度与展示形态"
  },
  table: {
    id: "table",
    label: "表格调整",
    description: "表格布局与标题"
  },
  general: {
    id: "general",
    label: "综合编辑",
    description: "无法明确归类时的通用安全编辑"
  }
};

export const WIDGET_EDIT_ROLE_LIST: readonly WidgetEditRole[] = [
  WIDGET_EDIT_ROLES.style,
  WIDGET_EDIT_ROLES["chart-visual"],
  WIDGET_EDIT_ROLES["chart-type"],
  WIDGET_EDIT_ROLES.content,
  WIDGET_EDIT_ROLES.kpi,
  WIDGET_EDIT_ROLES.table,
  WIDGET_EDIT_ROLES.general
];

/** 按模块类型给出推荐角色（用户可再改）；不含「自动」语义。 */
export function suggestEditRoleForWidget(widget: WidgetInstanceConfig): WidgetEditRole {
  if (isChart(widget)) {
    return WIDGET_EDIT_ROLES["chart-visual"];
  }
  if (widget.type === "metric.kpi") {
    return WIDGET_EDIT_ROLES.kpi;
  }
  if (widget.type === "table.basic") {
    return WIDGET_EDIT_ROLES.table;
  }
  if (widget.type === "builtin.text") {
    return WIDGET_EDIT_ROLES.style;
  }
  return WIDGET_EDIT_ROLES.general;
}

const OUTPUT_FORMAT =
  '{"action":"update_widget","widgetId":"...","patch":{"type"?:string,"layout"?:{"x"?:number,"y"?:number,"width"?:number,"height"?:number,"zIndex"?:number},"props"?:object},"summary":"中文说明"}';

const COMMON_RULES = [
  "只改当前选中的一个 Widget，输出严格 JSON，不要 Markdown。",
  `输出格式：${OUTPUT_FORMAT}`,
  "- widgetId 必须等于给定模块 id。",
  "- 数据仍来自 dataSourceRef，禁止伪造业务数据。",
  "- 不要改 id、dataSourceRef、其他 widgets。",
  "- 必须产生可校验的实质变更；配置已满足时不要编造无意义补丁。"
].join("\n");

function isChart(widget: WidgetInstanceConfig): widget is ChartWidgetConfig {
  return (
    widget.type === "chart.bar" ||
    widget.type === "chart.line" ||
    widget.type === "chart.pie" ||
    widget.type === "chart.map"
  );
}

function isChartTypeIntent(text: string): boolean {
  return /改成|改为|变成|换成|切换/.test(text)
    && /(折线|饼图|柱状|条形|地图|环形|chart\.(bar|line|pie|map)|bar|line|pie|map)/i.test(text);
}

function isStyleIntent(text: string): boolean {
  return /(样式|风格|外观|布局|位置|居中|靠左|靠右|对齐|字号|字体|颜色|配色|间距|边距|裁切|加高|加宽|缩小|放大|宽高|高度|宽度|tone|size|align|variant)/i.test(
    text
  );
}

function isChartVisualIntent(text: string): boolean {
  return /(图例|legend|tooltip|网格|grid|标签|label|平滑|smooth|圆角|radius|系列|series|视觉|展示效果|高亮|强调|渐变|areaStyle|itemStyle|坐标轴|xAxis|yAxis|visualMap)/i.test(
    text
  );
}

function isContentIntent(text: string): boolean {
  return /(文案|标题|内容|改名|改成「|改成"|改成'|叫做|显示为|文字)/i.test(text)
    && !isChartTypeIntent(text);
}

/**
 * 根据指令语义 + 当前模块类型选择编辑角色。
 */
export function detectWidgetEditRole(
  widget: WidgetInstanceConfig,
  instruction: string
): WidgetEditRole {
  const text = instruction.trim();

  if (isChartTypeIntent(text)) {
    return WIDGET_EDIT_ROLES["chart-type"];
  }

  if (isChart(widget) && isChartVisualIntent(text)) {
    return WIDGET_EDIT_ROLES["chart-visual"];
  }

  if (widget.type === "metric.kpi" && (isStyleIntent(text) || /指标|kpi|hero|icons/i.test(text))) {
    return WIDGET_EDIT_ROLES.kpi;
  }

  if (widget.type === "table.basic" && (isStyleIntent(text) || /表格|列宽|行高/.test(text))) {
    return WIDGET_EDIT_ROLES.table;
  }

  if (widget.type === "builtin.text" && isContentIntent(text) && !isStyleIntent(text)) {
    return WIDGET_EDIT_ROLES.content;
  }

  if (isStyleIntent(text) || widget.type === "builtin.text" || widget.type === "metric.kpi") {
    if (isChart(widget) && !isStyleIntent(text)) {
      return WIDGET_EDIT_ROLES["chart-visual"];
    }
    if (isChart(widget) && isStyleIntent(text) && isChartVisualIntent(text)) {
      return WIDGET_EDIT_ROLES["chart-visual"];
    }
    if (isChart(widget) && isStyleIntent(text)) {
      // 「图表样式」多数指 ECharts 视觉，而非 layout
      if (/(图例|配色|颜色|标签|网格|tooltip|系列|展示)/.test(text)) {
        return WIDGET_EDIT_ROLES["chart-visual"];
      }
      return WIDGET_EDIT_ROLES.style;
    }
    return WIDGET_EDIT_ROLES.style;
  }

  if (isContentIntent(text)) {
    return WIDGET_EDIT_ROLES.content;
  }

  if (isChart(widget)) {
    return WIDGET_EDIT_ROLES["chart-visual"];
  }

  if (widget.type === "table.basic") {
    return WIDGET_EDIT_ROLES.table;
  }

  return WIDGET_EDIT_ROLES.general;
}

export function buildRoleSystemPrompt(role: WidgetEditRole, widget: WidgetInstanceConfig): string {
  return [
    `你是大屏编辑助手中的「${role.label}」角色。`,
    `职责：${role.description}`,
    COMMON_RULES,
    "",
    roleFocusRules(role.id, widget)
  ].join("\n");
}

function roleFocusRules(roleId: WidgetEditRoleId, widget: WidgetInstanceConfig): string {
  switch (roleId) {
    case "style":
      return styleRoleRules(widget);
    case "chart-visual":
      return chartVisualRoleRules(widget);
    case "chart-type":
      return chartTypeRoleRules(widget);
    case "content":
      return contentRoleRules(widget);
    case "kpi":
      return kpiRoleRules(widget);
    case "table":
      return tableRoleRules(widget);
    case "general":
      return generalRoleRules(widget);
  }
}

function styleRoleRules(widget: WidgetInstanceConfig): string {
  const lines = [
    "本角色只处理样式与布局，不要改图表类型，不要写无关业务数据。",
    "优先字段：layout（x/y/width/height）、文本 align/size/tone、指标 variant、模块 title→name。"
  ];
  if (widget.type === "builtin.text") {
    lines.push(
      "文本可用：align（left|center|right）、size（sm|md|lg|xl）、tone（default|title|section|muted）、content、layout。",
      "禁止 advancedOptions / chartType。",
      "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"props\":{\"align\":\"center\",\"size\":\"lg\"}},\"summary\":\"标题居中并加大字号\"}"
    );
  } else if (widget.type === "metric.kpi") {
    lines.push(
      "指标卡可用：layout、variant（default|hero|icons）、title。",
      "禁止 advancedOptions / grid / series。",
      "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"layout\":{\"height\":140}},\"summary\":\"加高指标卡避免裁切\"}"
    );
  } else if (isChart(widget)) {
    lines.push(
      "图表布局问题改 layout；纯视觉（图例/配色/标签）应使用图表展示效果角色字段 advancedOptions。",
      "若用户明确要改图例/配色/标签，可写 advancedOptions，但仍禁止伪造 series.data。"
    );
  } else if (widget.type === "table.basic") {
    lines.push("表格样式主要靠 layout 调宽高位置；可用 title。禁止 advancedOptions。");
  }
  return lines.join("\n");
}

function chartVisualRoleRules(widget: WidgetInstanceConfig): string {
  if (!isChart(widget)) {
    return [
      "当前模块不是图表，无法使用图表展示效果角色的 advancedOptions。",
      "请改为 layout / 文本 props / 指标 variant 等本类型字段；不要输出 chartType。"
    ].join("\n");
  }
  return [
    "本角色专注图表展示效果，优先写 props.advancedOptions。",
    "允许：color、legend、tooltip、grid、xAxis/yAxis 样式、visualMap、series 的 smooth/radius/itemStyle/label/areaStyle/lineStyle 等。",
    "禁止：dataset、用 series.data 伪造业务数据、无必要地改 type/chartType。",
    "可顺带改 title；地图可调 roam、visualMap。",
    "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"props\":{\"advancedOptions\":{\"legend\":{\"show\":true},\"series\":[{\"label\":{\"show\":true}}]}}},\"summary\":\"显示图例与数值标签\"}"
  ].join("\n");
}

function chartTypeRoleRules(widget: WidgetInstanceConfig): string {
  return [
    "本角色负责图表类型切换。",
    "同时设置 type 与 props.chartType：chart.bar/bar、chart.line/line、chart.pie/pie、chart.map/map。",
    "地图必须带 props.map（china 或 fengqiao）。",
    widget.type === "builtin.text"
      ? "当前是文本模块，没有数据源，不能改成图表；请返回说明性错误补丁前先保证不改 type，或在 summary 说明无法转换。"
      : "保留 dataset 字段映射语义，不要改 dataSourceRef。",
    "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"type\":\"chart.line\",\"props\":{\"chartType\":\"line\",\"title\":\"趋势\"}},\"summary\":\"改为折线图\"}"
  ].join("\n");
}

function contentRoleRules(widget: WidgetInstanceConfig): string {
  if (widget.type === "builtin.text") {
    return [
      "本角色只改文案：content、tone、必要时 size/align。",
      "不要为了改文案去动无关 layout，除非用户同时要求位置。",
      "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"props\":{\"content\":\"全国图书零售监测数据\",\"tone\":\"title\"}},\"summary\":\"更新主标题文案\"}"
    ].join("\n");
  }
  return [
    "本角色改模块可见标题：props.title（图表）或 name（指标/表格）。",
    "不要改类型、不要写 advancedOptions，除非用户明确要求样式。"
  ].join("\n");
}

function kpiRoleRules(widget: WidgetInstanceConfig): string {
  if (widget.type !== "metric.kpi") {
    return "当前不是指标卡。若只需样式，改 layout；若是图表，走图表展示效果字段。";
  }
  return [
    "本角色专责指标卡：variant（default|hero|icons）、layout 宽高、title→name。",
    "禁止 advancedOptions / chartType / grid / series。",
    "裁切、字太挤 → 优先加高 height 或加宽 width。",
    "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"layout\":{\"height\":160},\"props\":{\"variant\":\"default\"}},\"summary\":\"加高指标卡并保持默认样式\"}"
  ].join("\n");
}

function tableRoleRules(widget: WidgetInstanceConfig): string {
  if (widget.type !== "table.basic") {
    return "当前不是表格。请勿改 columns.field。";
  }
  return [
    "本角色调整表格：layout、title（name）。",
    "禁止改 columns.field、禁止伪造行数据、禁止 advancedOptions。",
    "示例：{\"action\":\"update_widget\",\"widgetId\":\"...\",\"patch\":{\"layout\":{\"height\":360},\"props\":{\"title\":\"畅销书排行\"}},\"summary\":\"加高表格区域\"}"
  ].join("\n");
}

function generalRoleRules(widget: WidgetInstanceConfig): string {
  const typeHint = isChart(widget)
    ? "图表可改 title、advancedOptions；改类型需同时写 type 与 chartType。"
    : widget.type === "metric.kpi"
      ? "指标卡可改 variant、layout、title。"
      : widget.type === "builtin.text"
        ? "文本可改 content、align、size、tone、layout。"
        : widget.type === "table.basic"
          ? "表格可改 layout、title。"
          : "仅允许安全的 layout 与 title。";
  return [
    "本角色为综合兜底，选择最小必要补丁。",
    typeHint,
    "拿不准时优先 layout / title，避免写入非法字段。"
  ].join("\n");
}
