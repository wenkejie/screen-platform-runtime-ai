import type { ChartWidgetConfig, WidgetInstanceConfig } from "@screen-platform/protocol";
import {
  buildRoleSystemPrompt,
  detectWidgetEditRole,
  WIDGET_EDIT_ROLES,
  type WidgetEditRole,
  type WidgetEditRoleId
} from "./edit-roles";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type { WidgetEditRole, WidgetEditRoleId };

export interface ChatMessage {
  readonly role: "system" | "user" | "assistant";
  readonly content: string;
}

export type ChartEditChat = (messages: readonly ChatMessage[]) => Promise<string>;

export interface WidgetLayoutPatch {
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly zIndex?: number;
}

export interface ChartWidgetPatch {
  readonly type?: WidgetInstanceConfig["type"];
  readonly layout?: WidgetLayoutPatch;
  readonly props?: {
    readonly title?: string;
    readonly chartType?: "bar" | "line" | "pie" | "map";
    readonly map?: string;
    readonly roam?: boolean;
    readonly advancedOptions?: Record<string, unknown>;
    /** metric.kpi */
    readonly variant?: "default" | "hero" | "icons";
    /** builtin.text */
    readonly content?: string;
    readonly align?: "left" | "center" | "right";
    readonly size?: "sm" | "md" | "lg" | "xl";
    readonly tone?: "default" | "title" | "section" | "muted";
  };
}

export interface ChartEditModelReply {
  readonly action: "update_widget";
  readonly widgetId: string;
  readonly patch: ChartWidgetPatch;
  readonly summary: string;
}

export interface BuildChartEditMessagesResult {
  readonly messages: readonly ChatMessage[];
  readonly editRole: WidgetEditRole;
}

export function buildChartEditMessages(
  widget: WidgetInstanceConfig,
  instruction: string,
  roleOverride?: WidgetEditRoleId
): readonly ChatMessage[] {
  return buildChartEditMessagesWithRole(widget, instruction, roleOverride).messages;
}

export function buildChartEditMessagesWithRole(
  widget: WidgetInstanceConfig,
  instruction: string,
  roleOverride?: WidgetEditRoleId
): BuildChartEditMessagesResult {
  const resolved = roleOverride !== undefined
    ? WIDGET_EDIT_ROLES[roleOverride]
    : detectWidgetEditRole(widget, instruction);

  return {
    editRole: resolved,
    messages: [
      {
        role: "system",
        content: buildRoleSystemPrompt(resolved, widget)
      },
      {
        role: "user",
        content: [
          `编辑角色：${resolved.label}（${resolved.id}）`,
          `当前模块：\n${JSON.stringify(summarizeWidget(widget), null, 2)}`,
          `用户指令：${instruction}`
        ].join("\n\n")
      }
    ]
  };
}

export function parseChartEditReply(raw: string, expectedWidgetId: string): ChartEditModelReply | { error: string } {
  const jsonText = extractJsonObject(raw);
  if (jsonText === undefined) {
    return { error: "模型没有返回可解析的 JSON。" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    return { error: "模型返回的 JSON 无法解析。" };
  }

  if (!isRecord(parsed)) {
    return { error: "模型返回的内容不是对象。" };
  }

  if (parsed.action !== "update_widget") {
    return { error: "模型返回的 action 无效。" };
  }

  if (typeof parsed.widgetId !== "string" || parsed.widgetId !== expectedWidgetId) {
    return { error: "模型试图修改其他模块，已拒绝。" };
  }

  if (!isRecord(parsed.patch)) {
    return { error: "模型没有返回有效 patch。" };
  }

  const summary = typeof parsed.summary === "string" && parsed.summary.trim() !== ""
    ? parsed.summary.trim()
    : "已根据指令更新模块。";

  const patch = normalizePatch(parsed.patch);
  if ("error" in patch) {
    return patch;
  }

  if (!hasPatchContent(patch)) {
    return { error: "模型返回的 patch 为空，没有可应用的变更。" };
  }

  return {
    action: "update_widget",
    widgetId: expectedWidgetId,
    patch,
    summary
  };
}

function hasPatchContent(patch: ChartWidgetPatch): boolean {
  if (patch.type !== undefined) {
    return true;
  }
  if (patch.layout !== undefined && Object.keys(patch.layout).length > 0) {
    return true;
  }
  if (patch.props === undefined) {
    return false;
  }
  return Object.keys(patch.props).length > 0;
}

function normalizePatch(patch: Record<string, unknown>): ChartWidgetPatch | { error: string } {
  let type: WidgetInstanceConfig["type"] | undefined;
  if (patch.type !== undefined) {
    if (typeof patch.type !== "string") {
      return { error: "模型返回了不支持的组件类型。" };
    }
    if (!isAllowedType(patch.type)) {
      return {
        error: `模型返回了不支持的组件类型「${patch.type}」。可用：chart.bar / chart.line / chart.pie / chart.map / table.basic / metric.kpi / builtin.text。`
      };
    }
    type = patch.type;
  }

  const layout = normalizeLayout(patch.layout);
  if (layout !== undefined && "error" in layout) {
    return layout;
  }

  if (patch.props === undefined) {
    return {
      ...(type === undefined ? {} : { type }),
      ...(layout === undefined ? {} : { layout })
    };
  }

  if (!isRecord(patch.props)) {
    return { error: "模型返回的 props 无效。" };
  }

  const propsResult = normalizeProps(patch.props, type);
  if ("error" in propsResult) {
    return propsResult;
  }

  const result: ChartWidgetPatch = {
    ...(type === undefined ? {} : { type }),
    ...(layout === undefined ? {} : { layout })
  };
  if (Object.keys(propsResult).length > 0) {
    return { ...result, props: propsResult };
  }
  return result;
}

function normalizeLayout(raw: unknown): WidgetLayoutPatch | undefined | { error: string } {
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw)) {
    return { error: "模型返回的 layout 无效。" };
  }

  const next: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    zIndex?: number;
  } = {};

  for (const key of ["x", "y", "width", "height", "zIndex"] as const) {
    if (raw[key] === undefined) {
      continue;
    }
    if (typeof raw[key] !== "number" || !Number.isFinite(raw[key])) {
      return { error: `模型返回的 layout.${key} 无效。` };
    }
    if ((key === "width" || key === "height") && raw[key] <= 0) {
      return { error: `模型返回的 layout.${key} 必须为正数。` };
    }
    if (key === "zIndex" && !Number.isInteger(raw[key])) {
      return { error: "模型返回的 layout.zIndex 必须是整数。" };
    }
    next[key] = raw[key];
  }

  return Object.keys(next).length === 0 ? undefined : next;
}

function normalizeProps(
  props: Record<string, unknown>,
  type: WidgetInstanceConfig["type"] | undefined
): NonNullable<ChartWidgetPatch["props"]> | { error: string } {
  let title: string | undefined;
  let chartType: "bar" | "line" | "pie" | "map" | undefined;
  let map: string | undefined;
  let roam: boolean | undefined;
  let advancedOptions: Record<string, unknown> | undefined;
  let variant: "default" | "hero" | "icons" | undefined;
  let content: string | undefined;
  let align: "left" | "center" | "right" | undefined;
  let size: "sm" | "md" | "lg" | "xl" | undefined;
  let tone: "default" | "title" | "section" | "muted" | undefined;

  if (props.title !== undefined) {
    if (typeof props.title !== "string" || props.title.trim() === "") {
      return { error: "模型返回的 title 无效。" };
    }
    title = props.title;
  }

  if (props.chartType !== undefined) {
    if (
      props.chartType !== "bar" &&
      props.chartType !== "line" &&
      props.chartType !== "pie" &&
      props.chartType !== "map"
    ) {
      return { error: "模型返回的 chartType 无效。" };
    }
    chartType = props.chartType;
  }

  if (props.map !== undefined) {
    if (typeof props.map !== "string" || props.map.trim() === "") {
      return { error: "模型返回的 map 无效。" };
    }
    map = props.map.trim();
  }

  if (props.roam !== undefined) {
    if (typeof props.roam !== "boolean") {
      return { error: "模型返回的 roam 无效。" };
    }
    roam = props.roam;
  }

  if (props.advancedOptions !== undefined) {
    if (!isRecord(props.advancedOptions)) {
      return { error: "模型返回的 advancedOptions 无效。" };
    }
    advancedOptions = props.advancedOptions;
  }

  if (props.variant !== undefined) {
    if (props.variant !== "default" && props.variant !== "hero" && props.variant !== "icons") {
      return { error: "模型返回的 variant 无效（可用 default / hero / icons）。" };
    }
    variant = props.variant;
  }

  if (props.content !== undefined) {
    if (typeof props.content !== "string" || props.content.trim() === "") {
      return { error: "模型返回的 content 无效。" };
    }
    content = props.content;
  }

  if (props.align !== undefined) {
    if (props.align !== "left" && props.align !== "center" && props.align !== "right") {
      return { error: "模型返回的 align 无效。" };
    }
    align = props.align;
  }

  if (props.size !== undefined) {
    if (props.size !== "sm" && props.size !== "md" && props.size !== "lg" && props.size !== "xl") {
      return { error: "模型返回的 size 无效。" };
    }
    size = props.size;
  }

  if (props.tone !== undefined) {
    if (
      props.tone !== "default" &&
      props.tone !== "title" &&
      props.tone !== "section" &&
      props.tone !== "muted"
    ) {
      return { error: "模型返回的 tone 无效。" };
    }
    tone = props.tone;
  }

  if ((type === "chart.map" || chartType === "map") && map === undefined) {
    map = "china";
  }

  return {
    ...(title === undefined ? {} : { title }),
    ...(chartType === undefined ? {} : { chartType }),
    ...(map === undefined ? {} : { map }),
    ...(roam === undefined ? {} : { roam }),
    ...(advancedOptions === undefined ? {} : { advancedOptions }),
    ...(variant === undefined ? {} : { variant }),
    ...(content === undefined ? {} : { content }),
    ...(align === undefined ? {} : { align }),
    ...(size === undefined ? {} : { size }),
    ...(tone === undefined ? {} : { tone })
  };
}

function isAllowedType(type: string): type is WidgetInstanceConfig["type"] {
  return (
    type === "chart.bar" ||
    type === "chart.line" ||
    type === "chart.pie" ||
    type === "chart.map" ||
    type === "table.basic" ||
    type === "metric.kpi" ||
    type === "builtin.text"
  );
}

function summarizeWidget(widget: WidgetInstanceConfig): Record<string, unknown> {
  if (isChart(widget)) {
    if (widget.type === "chart.map") {
      return {
        id: widget.id,
        type: widget.type,
        name: widget.name,
        layout: widget.layout,
        props: {
          title: widget.props.title,
          chartType: widget.props.chartType,
          map: widget.props.map,
          roam: widget.props.roam,
          dataset: widget.props.dataset,
          advancedOptions: widget.props.advancedOptions
        },
        dataSourceRef: widget.dataSourceRef
      };
    }
    return {
      id: widget.id,
      type: widget.type,
      name: widget.name,
      layout: widget.layout,
      props: {
        title: widget.props.title,
        chartType: widget.props.chartType,
        dataset: widget.props.dataset,
        advancedOptions: widget.props.advancedOptions
      },
      dataSourceRef: widget.dataSourceRef
    };
  }

  return {
    id: widget.id,
    type: widget.type,
    name: widget.name,
    layout: widget.layout,
    props: widget.props,
    ...("dataSourceRef" in widget ? { dataSourceRef: widget.dataSourceRef } : {})
  };
}

function isChart(widget: WidgetInstanceConfig): widget is ChartWidgetConfig {
  return (
    widget.type === "chart.bar" ||
    widget.type === "chart.line" ||
    widget.type === "chart.pie" ||
    widget.type === "chart.map"
  );
}

function extractJsonObject(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1] !== undefined) {
    const inner = fenced[1].trim();
    if (inner.startsWith("{") && inner.endsWith("}")) {
      return inner;
    }
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return undefined;
}
