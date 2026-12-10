import type {
  ChartWidgetConfig,
  KpiWidgetConfig,
  ScreenConfig,
  TableWidgetConfig,
  WidgetInstanceConfig
} from "@screen-platform/protocol";
import { loadScreenConfig } from "@screen-platform/runtime-core";
import { sanitizeAdvancedOptions } from "@screen-platform/chart-engine";
import {
  buildChartEditMessagesWithRole,
  parseChartEditReply,
  type ChartEditChat,
  type ChartWidgetPatch,
  type WidgetEditRole,
  type WidgetEditRoleId
} from "./deepseek-chart-edit";

const DISPLAY_OPTIONS = "折线图、饼图、柱状图、地图、表格、指标";

export type DisplayStyle = "bar" | "line" | "pie" | "map" | "table" | "kpi";

export interface ApplyWidgetInstructionOptions {
  readonly chat?: ChartEditChat;
  /** 工作台手动指定的编辑角色；不传则按指令自动识别 */
  readonly editRoleId?: WidgetEditRoleId;
}

export type ApplyWidgetInstructionSource = "style" | "json" | "ai" | "none";

export interface ApplyWidgetInstructionResult {
  readonly ok: boolean;
  readonly changed: boolean;
  readonly config?: ScreenConfig;
  readonly note: string;
  readonly source: ApplyWidgetInstructionSource;
  readonly modelReply?: string;
  /** 失败/空操作时的附加诊断（如模型补丁原文），供工作台完整反馈 */
  readonly detail?: string;
  /** DeepSeek 对话选用的编辑角色 */
  readonly editRole?: WidgetEditRole;
}

interface StyleRule {
  readonly style: DisplayStyle;
  readonly label: string;
  readonly tokens: readonly string[];
}

const STYLE_RULES: readonly StyleRule[] = [
  { style: "line", label: "折线图", tokens: ["折线图", "折线", "曲线"] },
  { style: "pie", label: "饼图", tokens: ["饼图", "环形图", "环形"] },
  { style: "bar", label: "柱状图", tokens: ["柱状图", "柱状", "条形图", "条形"] },
  { style: "map", label: "地图", tokens: ["地图", "map", "行政区划", "乡镇地图", "中国地图"] },
  { style: "table", label: "表格", tokens: ["表格", "列表"] },
  { style: "kpi", label: "指标", tokens: ["指标卡", "指标"] }
];

interface FieldMap {
  readonly xField: string;
  readonly yField: string;
  readonly seriesField?: string;
  readonly unitField?: string;
}

export async function applyWidgetInstruction(
  input: unknown,
  widgetId: string,
  instruction: string,
  options?: ApplyWidgetInstructionOptions
): Promise<ApplyWidgetInstructionResult> {
  const loaded = loadScreenConfig(input);
  if (!loaded.ok) {
    return { ok: false, changed: false, note: "当前配置没有通过校验。", source: "none" };
  }

  const config = loaded.config;
  const widget = config.widgets.find((item) => item.id === widgetId);
  if (widget === undefined) {
    return unchanged(config, `没有找到模块「${widgetId}」。`);
  }

  const text = instruction.trim();
  if (text === "") {
    return unchanged(
      config,
      `请输入指令。可改类型（${DISPLAY_OPTIONS}）、粘贴 ECharts JSON，或在配置 DeepSeek 后用自然语言微调。`
    );
  }

  const jsonOptions = tryParseInstructionJson(text);
  if (jsonOptions !== undefined) {
    return applyAdvancedOptions(config, widget, jsonOptions, "json");
  }

  const detected = detectStyle(text);
  if (detected.ok && isPureStyleInstruction(text, detected.tokens)) {
    return applyStyleChange(config, widget, detected.style, detected.label, "style");
  }

  if (options?.chat !== undefined) {
    return applyWithChat(config, widget, text, options.chat, options.editRoleId);
  }

  if (detected.ok) {
    return applyStyleChange(config, widget, detected.style, detected.label, "style");
  }

  return unchanged(
    config,
    `没有识别出本地指令。可改类型（${DISPLAY_OPTIONS}）、粘贴 ECharts JSON，或配置 DEEPSEEK_API_KEY 后用自然语言。`
  );
}

async function applyWithChat(
  config: ScreenConfig,
  widget: WidgetInstanceConfig,
  instruction: string,
  chat: ChartEditChat,
  editRoleId?: WidgetEditRoleId
): Promise<ApplyWidgetInstructionResult> {
  const { messages, editRole } = buildChartEditMessagesWithRole(widget, instruction, editRoleId);
  let raw: string;
  try {
    raw = await chat(messages);
  } catch (error) {
    const message = error instanceof Error ? error.message : "DeepSeek 调用失败";
    return unchanged(
      config,
      message,
      "ai",
      undefined,
      error instanceof Error && error.stack !== undefined ? error.stack : "DeepSeek 请求异常，无原始回调。",
      editRole
    );
  }

  const parsed = parseChartEditReply(raw, widget.id);
  if ("error" in parsed) {
    return unchanged(
      config,
      parsed.error,
      "ai",
      raw,
      `角色：${editRole.label}\n解析失败。原始返回长度 ${String(raw.length)}。`,
      editRole
    );
  }

  const nextWidget = applyPatchToWidget(widget, parsed.patch);
  if ("error" in nextWidget) {
    return unchanged(
      config,
      nextWidget.error,
      "ai",
      raw,
      `角色：${editRole.label}\n模型补丁：\n${JSON.stringify(parsed.patch, null, 2)}`,
      editRole
    );
  }

  if (JSON.stringify(nextWidget) === JSON.stringify(widget)) {
    const alreadyHint = describeAlreadyAppliedStyle(widget, parsed.patch);
    return unchanged(
      config,
      alreadyHint ??
        "模型给出的修改与当前配置相同，未产生可应用的样式变更。请更具体说明（例如：加高到 140、字号 xl、显示图例）。",
      "ai",
      raw,
      `角色：${editRole.label}\n模型补丁（与当前配置等价）：\n${JSON.stringify(parsed.patch, null, 2)}\n\n模型摘要：${parsed.summary}`,
      editRole
    );
  }

  return commitWidget(
    config,
    widget.id,
    nextWidget,
    parsed.summary,
    "ai",
    raw,
    `角色：${editRole.label}（${editRole.id}）\n模型摘要：${parsed.summary}\n模型补丁：\n${JSON.stringify(parsed.patch, null, 2)}`,
    editRole
  );
}

/** 配置已满足模型补丁时，给出可读说明（避免用户以为指令失败）。 */
function describeAlreadyAppliedStyle(
  widget: WidgetInstanceConfig,
  patch: ChartWidgetPatch
): string | undefined {
  if (widget.type === "builtin.text" && patch.props?.align !== undefined) {
    const current = widget.props.align ?? "left";
    if (current === patch.props.align) {
      return `「${widgetLabel(widget)}」的 align 已是 ${current}。若预览仍未居中，属于渲染问题（已由 TextWidget 的 justify-content 对齐），请刷新预览后再看。`;
    }
  }
  return undefined;
}

function applyAdvancedOptions(
  config: ScreenConfig,
  widget: WidgetInstanceConfig,
  advancedOptions: Record<string, unknown>,
  source: ApplyWidgetInstructionSource
): ApplyWidgetInstructionResult {
  if (!isChart(widget)) {
    return unchanged(config, "只有图表模块支持 ECharts 参数。", source);
  }

  const sanitized = sanitizeAdvancedOptions(advancedOptions);
  if (sanitized === undefined) {
    return unchanged(config, "没有可用的 ECharts 参数，或参数都在黑名单中。", source);
  }

  const merged = mergeAdvanced(widget.props.advancedOptions, sanitized) ?? sanitized;
  return commitWidget(
    config,
    widget.id,
    withChartProps(widget, { advancedOptions: merged }),
    `已更新「${widgetLabel(widget)}」的图表参数。`,
    source
  );
}

function applyStyleChange(
  config: ScreenConfig,
  widget: WidgetInstanceConfig,
  style: DisplayStyle,
  label: string,
  source: ApplyWidgetInstructionSource
): ApplyWidgetInstructionResult {
  if (widget.type === "builtin.text") {
    return unchanged(config, "文本模块没有数据，不能改成图表。", source);
  }

  const current = currentStyle(widget);
  if (current === style) {
    return unchanged(config, `「${widgetLabel(widget)}」已经是${label}。`, source);
  }

  const nextWidget = convertWidget(widget, style, readFields(widget));
  return commitWidget(config, widget.id, nextWidget, `已将「${widgetLabel(widget)}」改为${label}。`, source);
}

function applyPatchToWidget(
  widget: WidgetInstanceConfig,
  patch: ChartWidgetPatch
): WidgetInstanceConfig | { error: string } {
  if (patch.type === "builtin.text" && widget.type !== "builtin.text") {
    return { error: "不支持把模块改成文本。" };
  }

  let current = widget;

  if (patch.type !== undefined && patch.type !== current.type) {
    if (current.type === "builtin.text") {
      return { error: "文本模块没有数据，不能改成图表。" };
    }
    const style = typeToStyle(patch.type);
    if (style === undefined) {
      return { error: "不支持的目标类型。" };
    }
    current = convertWidget(current, style, readFields(current), mapExtrasFromPatch(patch));
  }

  if (patch.layout !== undefined) {
    const layout = applyLayoutPatch(current.layout, patch.layout);
    if ("error" in layout) {
      return layout;
    }
    current = { ...current, layout };
  }

  if (patch.props === undefined) {
    return current;
  }

  if (!isChart(current)) {
    const withProps = applyNonChartProps(current, patch.props);
    if ("error" in withProps) {
      // 布局可能已改；图表字段对非图表无效时，保留 layout 变更并丢弃非法 props
      if (JSON.stringify(current.layout) !== JSON.stringify(widget.layout)) {
        return current;
      }
      return withProps;
    }
    return withProps;
  }

  const chartType = patch.props.chartType ?? current.props.chartType;
  const converted = current.props.chartType === chartType
    ? current
    : convertWidget(current, chartType, readFields(current), mapExtrasFromPatch(patch));
  if (!isChart(converted) || converted.props.chartType !== chartType) {
    return { error: "图表类型与 chartType 不一致。" };
  }

  const advanced = patch.props.advancedOptions === undefined
    ? converted.props.advancedOptions
    : mergeAdvanced(converted.props.advancedOptions, sanitizeAdvancedOptions(patch.props.advancedOptions));
  const title = patch.props.title ?? converted.props.title;

  return withChartProps(converted, {
    ...(title === undefined ? {} : { title }),
    ...(advanced === undefined ? {} : { advancedOptions: advanced }),
    ...(patch.props.map === undefined ? {} : { map: patch.props.map }),
    ...(patch.props.roam === undefined ? {} : { roam: patch.props.roam })
  });
}

function applyLayoutPatch(
  current: WidgetInstanceConfig["layout"],
  patch: NonNullable<ChartWidgetPatch["layout"]>
): WidgetInstanceConfig["layout"] | { error: string } {
  const next = {
    x: patch.x ?? current.x,
    y: patch.y ?? current.y,
    width: patch.width ?? current.width,
    height: patch.height ?? current.height,
    zIndex: patch.zIndex ?? current.zIndex
  };
  if (next.width <= 0 || next.height <= 0) {
    return { error: "layout 宽高必须为正数。" };
  }
  if (!Number.isInteger(next.zIndex)) {
    return { error: "layout.zIndex 必须是整数。" };
  }
  return next;
}

function applyNonChartProps(
  widget: Exclude<WidgetInstanceConfig, ChartWidgetConfig>,
  props: NonNullable<ChartWidgetPatch["props"]>
): WidgetInstanceConfig | { error: string } {
  const hasChartOnlyProps =
    props.advancedOptions !== undefined ||
    props.chartType !== undefined ||
    props.map !== undefined ||
    props.roam !== undefined;

  if (widget.type === "metric.kpi") {
    if (props.variant === undefined && props.title === undefined) {
      if (hasChartOnlyProps) {
        return {
          error:
            "指标卡不支持 advancedOptions/chartType。请改 layout（宽高）或 props.variant（default|hero|icons）。"
        };
      }
      return widget;
    }
    return {
      ...widget,
      ...(props.title === undefined ? {} : { name: props.title }),
      props: {
        ...widget.props,
        ...(props.variant === undefined ? {} : { variant: props.variant })
      }
    };
  }

  if (widget.type === "builtin.text") {
    if (
      props.content === undefined &&
      props.align === undefined &&
      props.size === undefined &&
      props.tone === undefined &&
      props.title === undefined
    ) {
      if (hasChartOnlyProps) {
        return {
          error: "文本模块不支持图表参数。请改 props.size/tone/align/content 或 layout。"
        };
      }
      return widget;
    }
    return {
      ...widget,
      ...(props.title === undefined ? {} : { name: props.title }),
      props: {
        ...widget.props,
        ...(props.content === undefined ? {} : { content: props.content }),
        ...(props.align === undefined ? {} : { align: props.align }),
        ...(props.size === undefined ? {} : { size: props.size }),
        ...(props.tone === undefined ? {} : { tone: props.tone })
      }
    };
  }

  if (widget.type === "table.basic") {
    if (props.title === undefined) {
      if (hasChartOnlyProps) {
        return {
          error: "表格不支持 advancedOptions。请改 layout（宽高位置）或 title。"
        };
      }
      return widget;
    }
    return { ...widget, name: props.title };
  }

  return widget;
}

function mapExtrasFromPatch(
  patch: ChartWidgetPatch
): { readonly map?: string; readonly roam?: boolean } | undefined {
  const map = patch.props?.map;
  const roam = patch.props?.roam;
  if (map === undefined && roam === undefined) {
    return undefined;
  }
  return {
    ...(map === undefined ? {} : { map }),
    ...(roam === undefined ? {} : { roam })
  };
}

function withChartProps(
  widget: ChartWidgetConfig,
  extras: {
    readonly title?: string;
    readonly advancedOptions?: Record<string, unknown>;
    readonly map?: string;
    readonly roam?: boolean;
  }
): ChartWidgetConfig {
  if (widget.type === "chart.map") {
    return {
      ...widget,
      props: {
        ...widget.props,
        ...(extras.title === undefined ? {} : { title: extras.title }),
        ...(extras.advancedOptions === undefined ? {} : { advancedOptions: extras.advancedOptions }),
        ...(extras.map === undefined ? {} : { map: extras.map }),
        ...(extras.roam === undefined ? {} : { roam: extras.roam })
      }
    };
  }
  if (widget.type === "chart.line") {
    return {
      ...widget,
      props: {
        ...widget.props,
        ...(extras.title === undefined ? {} : { title: extras.title }),
        ...(extras.advancedOptions === undefined ? {} : { advancedOptions: extras.advancedOptions })
      }
    };
  }
  if (widget.type === "chart.pie") {
    return {
      ...widget,
      props: {
        ...widget.props,
        ...(extras.title === undefined ? {} : { title: extras.title }),
        ...(extras.advancedOptions === undefined ? {} : { advancedOptions: extras.advancedOptions })
      }
    };
  }
  return {
    ...widget,
    props: {
      ...widget.props,
      ...(extras.title === undefined ? {} : { title: extras.title }),
      ...(extras.advancedOptions === undefined ? {} : { advancedOptions: extras.advancedOptions })
    }
  };
}

function commitWidget(
  config: ScreenConfig,
  widgetId: string,
  nextWidget: WidgetInstanceConfig,
  note: string,
  source: ApplyWidgetInstructionSource,
  modelReply?: string,
  detail?: string,
  editRole?: WidgetEditRole
): ApplyWidgetInstructionResult {
  const candidate: ScreenConfig = {
    ...config,
    widgets: config.widgets.map((item) => item.id === widgetId ? nextWidget : item)
  };
  const checked = loadScreenConfig(candidate);
  if (!checked.ok) {
    return unchanged(
      config,
      "展示方式没有通过校验，模块保持原样。",
      source,
      modelReply,
      detail ?? "loadScreenConfig 校验未通过。",
      editRole
    );
  }

  return {
    ok: true,
    changed: true,
    config: checked.config,
    note,
    source,
    ...(modelReply === undefined ? {} : { modelReply }),
    ...(detail === undefined ? {} : { detail }),
    ...(editRole === undefined ? {} : { editRole })
  };
}

function unchanged(
  config: ScreenConfig,
  note: string,
  source: ApplyWidgetInstructionSource = "none",
  modelReply?: string,
  detail?: string,
  editRole?: WidgetEditRole
): ApplyWidgetInstructionResult {
  return {
    ok: false,
    changed: false,
    config,
    note,
    source,
    ...(modelReply === undefined ? {} : { modelReply }),
    ...(detail === undefined ? {} : { detail }),
    ...(editRole === undefined ? {} : { editRole })
  };
}

function detectStyle(
  instruction: string
): { ok: true; style: DisplayStyle; label: string; tokens: readonly string[] } | { ok: false; note: string } {
  const matched = STYLE_RULES.filter((rule) => rule.tokens.some((token) => instruction.includes(token)));
  const first = matched[0];
  if (first === undefined) {
    return { ok: false, note: `没有识别出展示方式。可选：${DISPLAY_OPTIONS}。` };
  }
  if (matched.length > 1) {
    return {
      ok: false,
      note: `指令同时提到了${matched.map((rule) => rule.label).join("和")}，请只指定一种。`
    };
  }

  return { ok: true, style: first.style, label: first.label, tokens: first.tokens };
}

function isPureStyleInstruction(instruction: string, tokens: readonly string[]): boolean {
  let rest = instruction;
  for (const token of tokens) {
    rest = rest.split(token).join(" ");
  }
  rest = rest
    .replace(/改成|改为|变成|换成|请|一下|模块|图表|展示|方式|的/g, " ")
    .replace(/[，。,.!！？?\s]/g, "");
  return rest === "";
}

function tryParseInstructionJson(instruction: string): Record<string, unknown> | undefined {
  const trimmed = instruction.trim();
  if (!trimmed.startsWith("{")) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function mergeAdvanced(
  current: Record<string, unknown> | undefined,
  incoming: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (incoming === undefined) {
    return current;
  }
  if (current === undefined) {
    return incoming;
  }
  return deepMergeRecords(current, incoming);
}

function deepMergeRecords(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const existing = result[key];
    if (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value) &&
      typeof existing === "object" &&
      existing !== null &&
      !Array.isArray(existing)
    ) {
      result[key] = deepMergeRecords(existing as Record<string, unknown>, value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function currentStyle(widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>): DisplayStyle {
  switch (widget.type) {
    case "chart.line":
      return "line";
    case "chart.pie":
      return "pie";
    case "chart.map":
      return "map";
    case "chart.bar":
      return "bar";
    case "table.basic":
      return "table";
    case "metric.kpi":
      return "kpi";
  }
}

function typeToStyle(type: WidgetInstanceConfig["type"]): DisplayStyle | undefined {
  switch (type) {
    case "chart.line":
      return "line";
    case "chart.pie":
      return "pie";
    case "chart.map":
      return "map";
    case "chart.bar":
      return "bar";
    case "table.basic":
      return "table";
    case "metric.kpi":
      return "kpi";
    case "builtin.text":
      return undefined;
  }
}

function widgetLabel(widget: WidgetInstanceConfig): string {
  return widget.name ?? widget.id;
}

function readFields(widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>): FieldMap {
  if (isChart(widget)) {
    const seriesField = widget.props.dataset.seriesField;
    if (seriesField === undefined) {
      return { xField: widget.props.dataset.xField, yField: widget.props.dataset.yField };
    }
    return {
      xField: widget.props.dataset.xField,
      yField: widget.props.dataset.yField,
      seriesField
    };
  }

  if (widget.type === "table.basic") {
    const first = widget.props.columns[0];
    const second = widget.props.columns[1] ?? first;
    const third = widget.props.columns[2];
    const xField = first?.field ?? "label";
    const yField = second?.field ?? "value";
    if (third === undefined) {
      return { xField, yField };
    }
    return { xField, yField, unitField: third.field };
  }

  if (widget.props.unitField === undefined) {
    return { xField: widget.props.labelField, yField: widget.props.valueField };
  }
  return {
    xField: widget.props.labelField,
    yField: widget.props.valueField,
    unitField: widget.props.unitField
  };
}

function convertWidget(
  widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>,
  style: DisplayStyle,
  fields: FieldMap,
  mapExtras?: { readonly map?: string; readonly roam?: boolean }
): WidgetInstanceConfig {
  if (style === "table") {
    return toTable(widget, fields);
  }
  if (style === "kpi") {
    return toKpi(widget, fields);
  }
  return toChart(widget, style, fields, mapExtras);
}

function toChart(
  widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>,
  style: "bar" | "line" | "pie" | "map",
  fields: FieldMap,
  mapExtras?: { readonly map?: string; readonly roam?: boolean }
): ChartWidgetConfig {
  const dataset = fields.seriesField === undefined
    ? { xField: fields.xField, yField: fields.yField }
    : { xField: fields.xField, yField: fields.yField, seriesField: fields.seriesField };
  const title = isChart(widget) ? widget.props.title : widget.name;
  const palette = isChart(widget) ? widget.props.palette : undefined;
  const advancedOptions = isChart(widget) ? widget.props.advancedOptions : undefined;
  const sharedProps = {
    ...(title === undefined ? {} : { title }),
    dataset,
    ...(palette === undefined ? {} : { palette }),
    ...(advancedOptions === undefined ? {} : { advancedOptions })
  };
  const shared = {
    ...identity(widget),
    dataSourceRef: widget.dataSourceRef
  };

  if (style === "map") {
    const previousMap = widget.type === "chart.map" ? widget.props.map : undefined;
    const previousRoam = widget.type === "chart.map" ? widget.props.roam : undefined;
    const mapName = mapExtras?.map?.trim() || previousMap || guessMapId(widget);
    return {
      ...shared,
      type: "chart.map",
      props: {
        ...sharedProps,
        chartType: "map",
        map: mapName,
        ...(mapExtras?.roam === undefined && previousRoam === undefined
          ? {}
          : { roam: mapExtras?.roam ?? previousRoam })
      }
    };
  }

  if (style === "line") {
    return { ...shared, type: "chart.line", props: { ...sharedProps, chartType: "line" } };
  }
  if (style === "pie") {
    return { ...shared, type: "chart.pie", props: { ...sharedProps, chartType: "pie" } };
  }
  return { ...shared, type: "chart.bar", props: { ...sharedProps, chartType: "bar" } };
}

function guessMapId(widget: WidgetInstanceConfig): string {
  const hay = `${widget.id} ${widget.name ?? ""}`.toLowerCase();
  if (/fengqiao|huimin|village|村|枫桥|惠民/.test(hay)) {
    return "fengqiao";
  }
  return "china";
}

function toTable(
  widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>,
  fields: FieldMap
): TableWidgetConfig {
  const columns = [
    { field: fields.xField, title: columnTitle(widget, fields.xField) },
    { field: fields.yField, title: columnTitle(widget, fields.yField) }
  ];
  const extraField = fields.seriesField ?? fields.unitField;
  if (extraField !== undefined) {
    columns.push({ field: extraField, title: columnTitle(widget, extraField) });
  }

  return {
    ...identity(widget),
    type: "table.basic",
    props: { columns },
    dataSourceRef: widget.dataSourceRef
  };
}

function toKpi(
  widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>,
  fields: FieldMap
): KpiWidgetConfig {
  return {
    ...identity(widget),
    type: "metric.kpi",
    props: {
      labelField: fields.xField,
      valueField: fields.yField,
      ...(fields.unitField === undefined ? {} : { unitField: fields.unitField })
    },
    dataSourceRef: widget.dataSourceRef
  };
}

function columnTitle(
  widget: Exclude<WidgetInstanceConfig, { type: "builtin.text" }>,
  field: string
): string {
  if (widget.type !== "table.basic") {
    return field;
  }
  return widget.props.columns.find((column) => column.field === field)?.title ?? field;
}

function identity(widget: WidgetInstanceConfig): { id: string; name?: string; layout: WidgetInstanceConfig["layout"] } {
  if (widget.name === undefined) {
    return { id: widget.id, layout: widget.layout };
  }
  return { id: widget.id, layout: widget.layout, name: widget.name };
}

function isChart(widget: WidgetInstanceConfig): widget is ChartWidgetConfig {
  return (
    widget.type === "chart.bar" ||
    widget.type === "chart.line" ||
    widget.type === "chart.pie" ||
    widget.type === "chart.map"
  );
}
