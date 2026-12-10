import { SCREEN_SCHEMA_VERSION } from "@screen-platform/protocol";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim() !== "") {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug === "" ? "generated-screen" : slug;
}

/**
 * Agent 侧补全模型常漏的顶层字段。运行时仍走 loadScreenConfig，不做猜测修复。
 */
export function normalizeGeneratedScreen(input: unknown, brief: string): unknown {
  if (!isRecord(input)) {
    return input;
  }

  const next: Record<string, unknown> = { ...input };
  const briefName = brief.trim() === "" ? "生成大屏" : brief.trim().slice(0, 32);

  if (next.schemaVersion !== SCREEN_SCHEMA_VERSION) {
    next.schemaVersion = SCREEN_SCHEMA_VERSION;
  }

  const name = nonEmptyString(next.name) ?? briefName;
  next.name = name;

  const id = nonEmptyString(next.id) ?? slugify(name);
  next.id = id;

  if (!isRecord(next.theme)) {
    const themeId = nonEmptyString(next.theme) ?? "default-dark";
    next.theme = {
      id: themeId,
      tokens: {
        "color.background": "#07111f",
        "color.text": "#e8f4ff",
        "color.accent": "#38bdf8",
        "color.panel": "#0d1b2e"
      }
    };
  } else {
    const theme = { ...next.theme };
    theme.id = nonEmptyString(theme.id) ?? "default-dark";
    if (!isRecord(theme.tokens)) {
      theme.tokens = {
        "color.background": "#07111f",
        "color.text": "#e8f4ff",
        "color.accent": "#38bdf8",
        "color.panel": "#0d1b2e"
      };
    }
    next.theme = theme;
  }

  if (!isRecord(next.viewport)) {
    next.viewport = { width: 1920, height: 1080, scaleMode: "fit" };
  } else {
    const viewport = { ...next.viewport };
    if (typeof viewport.width !== "number" || !(viewport.width > 0)) {
      viewport.width = 1920;
    }
    if (typeof viewport.height !== "number" || !(viewport.height > 0)) {
      viewport.height = 1080;
    }
    if (
      viewport.scaleMode !== "fit" &&
      viewport.scaleMode !== "fill" &&
      viewport.scaleMode !== "stretch" &&
      viewport.scaleMode !== "none"
    ) {
      viewport.scaleMode = "fit";
    }
    next.viewport = viewport;
  }

  if (!Array.isArray(next.interactions)) {
    next.interactions = [];
  }

  if (!Array.isArray(next.dataSources)) {
    next.dataSources = [];
  } else {
    next.dataSources = next.dataSources.map((item, index) => normalizeDataSource(item, index));
  }

  const viewportWidth =
    isRecord(next.viewport) && typeof next.viewport.width === "number" ? next.viewport.width : 1920;
  const viewportHeight =
    isRecord(next.viewport) && typeof next.viewport.height === "number" ? next.viewport.height : 1080;

  if (!Array.isArray(next.widgets)) {
    next.widgets = [];
  } else {
    next.widgets = next.widgets
      .map((item, index) => normalizeWidget(item, index, viewportWidth, viewportHeight))
      .filter((item): item is Record<string, unknown> => item !== undefined);
  }

  next.dataSources = ensureDataSourcesForWidgets(
    Array.isArray(next.dataSources) ? next.dataSources : [],
    Array.isArray(next.widgets) ? next.widgets : []
  );

  next.metadata = normalizeMetadata(next.metadata, briefName, id);

  return next;
}

function ensureDataSourcesForWidgets(
  dataSources: unknown[],
  widgets: unknown[]
): Record<string, unknown>[] {
  const normalized = dataSources.map((item, index) => normalizeDataSource(item, index));
  const existing = new Set(
    normalized
      .map((item) => nonEmptyString(item.id))
      .filter((id): id is string => id !== undefined)
  );

  for (const widget of widgets) {
    if (!isRecord(widget)) {
      continue;
    }
    const ref = nonEmptyString(widget.dataSourceRef);
    if (ref === undefined || existing.has(ref)) {
      continue;
    }
    existing.add(ref);
    normalized.push({
      id: ref,
      type: "static",
      name: ref,
      options: {
        data: defaultDataForWidgetType(nonEmptyString(widget.type))
      }
    });
  }
  return normalized;
}

function defaultDataForWidgetType(type: string | undefined): unknown {
  if (type === "metric.kpi") {
    return [
      { label: "指标一", value: 1280, unit: "项" },
      { label: "指标二", value: 860, unit: "项" },
      { label: "指标三", value: 640, unit: "项" },
      { label: "指标四", value: 420, unit: "项" }
    ];
  }
  if (type === "table.basic") {
    return [
      { name: "项目一", value: 320 },
      { name: "项目二", value: 280 },
      { name: "项目三", value: 210 }
    ];
  }
  return [
    { category: "分类一", value: 320, name: "分类一" },
    { category: "分类二", value: 280, name: "分类二" },
    { category: "分类三", value: 210, name: "分类三" }
  ];
}

function normalizeDataSource(input: unknown, index: number): Record<string, unknown> {
  const base = isRecord(input) ? { ...input } : {};
  const id = nonEmptyString(base.id) ?? `ds-${String(index + 1)}`;
  const optionsRaw = isRecord(base.options) ? base.options : {};
  const options: Record<string, unknown> = {
    data: "data" in optionsRaw ? optionsRaw.data : []
  };
  const cleaned: Record<string, unknown> = {
    id,
    type: "static",
    options
  };
  const name = nonEmptyString(base.name);
  if (name !== undefined) {
    cleaned.name = name;
  }
  return cleaned;
}

function normalizeWidget(
  input: unknown,
  index: number,
  viewportWidth: number,
  viewportHeight: number
): Record<string, unknown> | undefined {
  if (!isRecord(input)) {
    return undefined;
  }
  const next: Record<string, unknown> = { ...input };
  const widgetId = nonEmptyString(next.id) ?? `widget-${String(index + 1)}`;
  next.id = widgetId;
  next.layout = normalizeLayout(next.layout, index, viewportWidth, viewportHeight);

  const type = nonEmptyString(next.type);
  if (type === undefined) {
    return undefined;
  }
  next.type = type;

  if (type === "builtin.text") {
    next.props = normalizeTextProps(next.props, widgetId);
    delete next.dataSourceRef;
  } else if (type === "metric.kpi") {
    next.props = normalizeKpiProps(next.props);
    next.dataSourceRef = nonEmptyString(next.dataSourceRef) ?? "kpi-metrics";
  } else if (type === "chart.bar" || type === "chart.line" || type === "chart.pie") {
    const chartType = type === "chart.bar" ? "bar" : type === "chart.line" ? "line" : "pie";
    next.props = normalizeChartProps(next.props, chartType);
    next.dataSourceRef = nonEmptyString(next.dataSourceRef) ?? "region-bars";
  } else if (type === "chart.map") {
    next.props = normalizeMapProps(next.props);
    next.dataSourceRef = nonEmptyString(next.dataSourceRef) ?? "region-bars";
  } else if (type === "table.basic") {
    next.props = normalizeTableProps(next.props);
    next.dataSourceRef = nonEmptyString(next.dataSourceRef) ?? "detail-table";
  }

  // 去掉模型常加的额外字段，避免 .strict() 整 widget 失败
  const cleaned: Record<string, unknown> = {
    id: next.id,
    type: next.type,
    layout: next.layout,
    props: next.props
  };
  const name = nonEmptyString(next.name);
  if (name !== undefined) {
    cleaned.name = name;
  }
  if (type !== "builtin.text") {
    const dataSourceRef = nonEmptyString(next.dataSourceRef);
    if (dataSourceRef !== undefined) {
      cleaned.dataSourceRef = dataSourceRef;
    }
  }
  return cleaned;
}

function normalizeLayout(
  layout: unknown,
  index: number,
  viewportWidth: number,
  viewportHeight: number
): Record<string, unknown> {
  const raw = isRecord(layout) ? layout : {};
  const x = finiteNumber(raw.x) ?? 40;
  const y = finiteNumber(raw.y) ?? 40 + index * 120;
  let width = positiveNumber(raw.width) ?? positiveNumber(raw.w) ?? 400;
  let height = positiveNumber(raw.height) ?? positiveNumber(raw.h) ?? 120;
  let zIndex = intNumber(raw.zIndex) ?? intNumber(raw.z) ?? 1;

  // 常见模型错误：百分比 / 过大导致异常；裁到视口内正数
  if (width > viewportWidth) {
    width = Math.max(1, viewportWidth - Math.max(0, x));
  }
  if (height > viewportHeight) {
    height = Math.max(1, viewportHeight - Math.max(0, y));
  }
  if (width <= 0) {
    width = 400;
  }
  if (height <= 0) {
    height = 120;
  }
  if (!Number.isInteger(zIndex)) {
    zIndex = Math.round(zIndex);
  }

  return {
    x,
    y,
    width,
    height,
    zIndex
  };
}

function normalizeTextProps(props: unknown, fallbackId: string): Record<string, unknown> {
  const raw = isRecord(props) ? { ...props } : {};
  const content = nonEmptyString(raw.content) ?? fallbackId;
  const next: Record<string, unknown> = { content };
  if (raw.align === "left" || raw.align === "center" || raw.align === "right") {
    next.align = raw.align;
  }
  return next;
}

function normalizeKpiProps(props: unknown): Record<string, unknown> {
  const raw = isRecord(props) ? { ...props } : {};
  const next: Record<string, unknown> = {
    labelField: nonEmptyString(raw.labelField) ?? "label",
    valueField: nonEmptyString(raw.valueField) ?? "value"
  };
  const unitField = nonEmptyString(raw.unitField);
  if (unitField !== undefined) {
    next.unitField = unitField;
  }
  return next;
}

function normalizeChartProps(
  props: unknown,
  chartType: "bar" | "line" | "pie"
): Record<string, unknown> {
  const raw = isRecord(props) ? { ...props } : {};
  const datasetRaw = isRecord(raw.dataset) ? raw.dataset : {};
  const next: Record<string, unknown> = {
    chartType,
    dataset: {
      xField: nonEmptyString(datasetRaw.xField) ?? (chartType === "pie" ? "name" : "category"),
      yField: nonEmptyString(datasetRaw.yField) ?? "value",
      ...(nonEmptyString(datasetRaw.seriesField) === undefined
        ? {}
        : { seriesField: nonEmptyString(datasetRaw.seriesField) })
    }
  };
  const title = nonEmptyString(raw.title);
  if (title !== undefined) {
    next.title = title;
  }
  if (isRecord(raw.palette)) {
    next.palette = raw.palette;
  }
  if (isRecord(raw.advancedOptions)) {
    next.advancedOptions = raw.advancedOptions;
  }
  return next;
}

function normalizeMapProps(props: unknown): Record<string, unknown> {
  const raw = isRecord(props) ? { ...props } : {};
  const datasetRaw = isRecord(raw.dataset) ? raw.dataset : {};
  const mapName = nonEmptyString(raw.map) ?? "china";
  const next: Record<string, unknown> = {
    chartType: "map",
    map: mapName,
    dataset: {
      xField: nonEmptyString(datasetRaw.xField) ?? "name",
      yField: nonEmptyString(datasetRaw.yField) ?? "value"
    }
  };
  const title = nonEmptyString(raw.title);
  if (title !== undefined) {
    next.title = title;
  }
  if (typeof raw.roam === "boolean") {
    next.roam = raw.roam;
  }
  if (isRecord(raw.palette)) {
    next.palette = raw.palette;
  }
  if (isRecord(raw.advancedOptions)) {
    next.advancedOptions = raw.advancedOptions;
  }
  return next;
}

function normalizeTableProps(props: unknown): Record<string, unknown> {
  const raw = isRecord(props) ? { ...props } : {};
  const columnsRaw = Array.isArray(raw.columns) ? raw.columns : [];
  const columns = columnsRaw
    .map((column) => {
      if (!isRecord(column)) {
        return undefined;
      }
      const field = nonEmptyString(column.field);
      const title = nonEmptyString(column.title);
      if (field === undefined || title === undefined) {
        return undefined;
      }
      return { field, title };
    })
    .filter((column): column is { field: string; title: string } => column !== undefined);

  return {
    columns:
      columns.length > 0
        ? columns
        : [
            { field: "name", title: "名称" },
            { field: "value", title: "数值" }
          ]
  };
}

function normalizeMetadata(
  metadata: unknown,
  briefName: string,
  screenId: string
): Record<string, unknown> {
  const base = isRecord(metadata) ? { ...metadata } : {};
  const next: Record<string, unknown> = {
    createdBy: nonEmptyString(base.createdBy) ?? "screen-agent",
    description: typeof base.description === "string" ? base.description : briefName
  };

  if (Array.isArray(base.tags)) {
    const tags = base.tags.filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "");
    if (tags.length > 0) {
      next.tags = tags;
    }
  }

  if (typeof base.createdAt === "string" && base.createdAt.trim() !== "") {
    next.createdAt = base.createdAt;
  }
  if (typeof base.updatedAt === "string" && base.updatedAt.trim() !== "") {
    next.updatedAt = base.updatedAt;
  }

  const design = normalizeDesign(base.design, screenId);
  if (design !== undefined) {
    next.design = design;
  }

  return next;
}

function normalizeDesign(
  design: unknown,
  screenId: string
): { assetId: string; width: number; height: number } | undefined {
  if (design === undefined || design === null) {
    return undefined;
  }
  // 文本生成场景常给出残缺 design；不完整则丢弃，避免 SCHEMA_INVALID。
  if (!isRecord(design)) {
    return undefined;
  }

  const assetId = nonEmptyString(design.assetId) ?? nonEmptyString(design.id) ?? screenId;
  const width = positiveNumber(design.width) ?? positiveNumber(design.w);
  const height = positiveNumber(design.height) ?? positiveNumber(design.h);
  if (width === undefined || height === undefined) {
    return undefined;
  }

  return { assetId, width, height };
}

function positiveNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/%$/, ""));
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return undefined;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/%$/, ""));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function intNumber(value: unknown): number | undefined {
  const num = finiteNumber(value);
  if (num === undefined) {
    return undefined;
  }
  return Math.trunc(num);
}
