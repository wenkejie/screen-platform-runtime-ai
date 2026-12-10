import type {
  ChartBarWidgetConfig,
  ChartCartesianWidgetConfig,
  ChartMapWidgetConfig,
  ChartWidgetConfig
} from "@screen-platform/protocol";
import { readRecordRows } from "@screen-platform/shared";
import { resolveChartColors } from "@screen-platform/theme";

export interface BarChartSeries {
  readonly name?: string;
  readonly type: "bar";
  readonly data: readonly number[];
  readonly itemStyle: {
    readonly borderRadius: readonly [number, number, number, number];
  };
}

export interface BarChartOption {
  readonly color: readonly string[];
  readonly tooltip: { readonly trigger: "axis" };
  readonly grid: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
    readonly containLabel: true;
  };
  readonly xAxis: {
    readonly type: "category";
    readonly data: readonly string[];
    readonly axisLabel: { readonly color: string };
    readonly axisLine: { readonly lineStyle: { readonly color: string } };
  };
  readonly yAxis: {
    readonly type: "value";
    readonly axisLabel: { readonly color: string };
    readonly splitLine: { readonly lineStyle: { readonly color: string } };
  };
  readonly series: readonly BarChartSeries[];
}

export type BarChartBuildResult =
  | { readonly ok: true; readonly option: BarChartOption }
  | { readonly ok: false; readonly message: string };

export interface LineChartSeries {
  readonly name?: string;
  readonly type: "line";
  readonly smooth: true;
  readonly data: readonly number[];
}

export interface LineChartOption {
  readonly color: readonly string[];
  readonly tooltip: { readonly trigger: "axis" };
  readonly grid: BarChartOption["grid"];
  readonly xAxis: BarChartOption["xAxis"];
  readonly yAxis: BarChartOption["yAxis"];
  readonly series: readonly LineChartSeries[];
}

export interface PieChartOption {
  readonly color: readonly string[];
  readonly tooltip: { readonly trigger: "item" };
  readonly series: readonly [{
    readonly type: "pie";
    readonly radius: readonly [string, string];
    readonly data: readonly { readonly name: string; readonly value: number }[];
  }];
}

export interface MapChartSeries {
  readonly type: "map";
  readonly map: string;
  readonly roam: boolean;
  readonly data: readonly { readonly name: string; readonly value: number }[];
  readonly itemStyle: {
    readonly areaColor: string;
    readonly borderColor: string;
    readonly borderWidth: number;
  };
  readonly label: {
    readonly show: boolean;
    readonly color: string;
    readonly fontSize: number;
  };
  readonly emphasis: {
    readonly label: { readonly color: string };
    readonly itemStyle: { readonly areaColor: string };
  };
}

export interface MapChartOption {
  readonly color: readonly string[];
  readonly tooltip: { readonly trigger: "item"; readonly formatter?: string };
  readonly visualMap: {
    readonly show: boolean;
    readonly min: number;
    readonly max: number;
    readonly left: number | string;
    readonly bottom: number | string;
    readonly text: readonly [string, string];
    readonly calculable: boolean;
    readonly inRange: { readonly color: readonly string[] };
    readonly textStyle: { readonly color: string };
  };
  readonly series: readonly [MapChartSeries];
}

export type ChartOption = BarChartOption | LineChartOption | PieChartOption | MapChartOption;

export type ChartBuildResult =
  | { readonly ok: true; readonly option: ChartOption }
  | { readonly ok: false; readonly message: string };

const ADVANCED_OPTION_BLOCKLIST = new Set([
  "dataset",
  "data",
  "graphic",
  "timeline",
  "media",
  "options",
  "baseOption"
]);

export function buildBarChartOption(
  props: ChartBarWidgetConfig["props"],
  data: unknown,
  tokens: Readonly<Record<string, string>>
): BarChartBuildResult {
  const built = readChartSeries(props.dataset, data, "柱状图");
  if (!built.ok) {
    return built;
  }

  const option = toBarOption(resolveChartColors(props.palette, tokens), built);
  return {
    ok: true,
    option: mergeAdvancedOptions(option, props.advancedOptions) as unknown as BarChartOption
  };
}

export function buildChartOption(
  props: ChartCartesianWidgetConfig["props"],
  data: unknown,
  tokens: Readonly<Record<string, string>>
): ChartBuildResult {
  const label = props.chartType === "line" ? "折线图" : props.chartType === "pie" ? "饼图" : "柱状图";
  const built = readChartSeries(props.dataset, data, label);
  if (!built.ok) {
    return built;
  }

  const color = resolveChartColors(props.palette, tokens);
  const base = props.chartType === "pie"
    ? toPieOption(color, built)
    : props.chartType === "line"
      ? toLineOption(color, built)
      : toBarOption(color, built);

  return {
    ok: true,
    option: preserveChartData(mergeAdvancedOptions(base, props.advancedOptions), base)
  };
}

export function buildMapChartOption(
  props: ChartMapWidgetConfig["props"],
  data: unknown,
  tokens: Readonly<Record<string, string>>
): ChartBuildResult {
  const built = readChartSeries(props.dataset, data, "地图");
  if (!built.ok) {
    return built;
  }

  const color = resolveChartColors(props.palette, tokens);
  const base = toMapOption(props.map, props.roam !== false, color, built);
  return {
    ok: true,
    option: preserveChartData(mergeAdvancedOptions(base, props.advancedOptions), base)
  };
}

export function sanitizeAdvancedOptions(
  input: unknown
): Record<string, unknown> | undefined {
  if (!isPlainObject(input)) {
    return undefined;
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (ADVANCED_OPTION_BLOCKLIST.has(key)) {
      continue;
    }
    cleaned[key] = value;
  }

  return Object.keys(cleaned).length === 0 ? undefined : cleaned;
}

function mergeAdvancedOptions(
  base: ChartOption,
  advanced: ChartWidgetConfig["props"]["advancedOptions"]
): Record<string, unknown> {
  const sanitized = sanitizeAdvancedOptions(advanced);
  if (sanitized === undefined) {
    return { ...base };
  }
  return deepMerge(base as unknown as Record<string, unknown>, sanitized);
}

function preserveChartData(merged: Record<string, unknown>, base: ChartOption): ChartOption {
  const next = { ...merged };
  const baseSeries = base.series;

  if (Array.isArray(next.series) && Array.isArray(baseSeries)) {
    next.series = next.series.map((item, index) => {
      const source = baseSeries[index] ?? baseSeries[0];
      if (!isPlainObject(item) || source === undefined) {
        return item;
      }
      const preserved: Record<string, unknown> = { ...item };
      if ("data" in source) {
        preserved.data = source.data;
      }
      if (isPlainObject(source) && typeof source.map === "string") {
        preserved.map = source.map;
        preserved.type = "map";
      }
      return preserved;
    });
  } else {
    next.series = base.series;
  }

  if ("xAxis" in base && isPlainObject(base.xAxis) && "data" in base.xAxis) {
    const currentAxis = next.xAxis;
    // Horizontal bars may flip xAxis to value; only restore category data when still category.
    if (isPlainObject(currentAxis) && currentAxis.type !== "value") {
      next.xAxis = { ...currentAxis, data: base.xAxis.data };
    } else if (!isPlainObject(currentAxis)) {
      next.xAxis = base.xAxis;
    }
  }

  return next as unknown as ChartOption;
}

function deepMerge(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const [key, value] of Object.entries(override)) {
    // Top-level advancedOptions already sanitized; nested `data` is allowed for axis categories.
    // Series business `data` is still preserved below when merging series items.

    const existing = result[key];
    if (Array.isArray(value)) {
      if (Array.isArray(existing)) {
        result[key] = value.map((item, index) => {
          const baseItem = existing[index];
          if (isPlainObject(item) && isPlainObject(baseItem)) {
            const mergedItem = deepMerge(baseItem, item);
            if ("data" in baseItem) {
              mergedItem.data = baseItem.data;
            }
            return mergedItem;
          }
          return item;
        });
      } else {
        result[key] = value;
      }
      continue;
    }

    if (isPlainObject(value) && isPlainObject(existing)) {
      result[key] = deepMerge(existing, value);
      continue;
    }

    result[key] = value;
  }

  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readChartSeries(
  dataset: ChartWidgetConfig["props"]["dataset"],
  data: unknown,
  label: string
): SeriesBuild {
  const rows = readRecordRows(data);
  if (rows === undefined) {
    return { ok: false, message: `${label}数据必须是对象数组` };
  }
  if (rows.length === 0) {
    return { ok: false, message: `${label}数据为空` };
  }

  const seriesField = dataset.seriesField;
  return seriesField === undefined
    ? buildSingleSeries(rows, dataset.xField, dataset.yField, label)
    : buildGroupedSeries(rows, dataset.xField, dataset.yField, seriesField, label);
}

function toBarOption(color: readonly string[], built: Extract<SeriesBuild, { ok: true }>): BarChartOption {
  return {
    color,
    tooltip: { trigger: "axis" },
    grid: { left: 24, right: 24, top: 24, bottom: 24, containLabel: true },
    xAxis: categoryAxis(built.categories),
    yAxis: valueAxis(),
    series: built.series
  };
}

function toLineOption(color: readonly string[], built: Extract<SeriesBuild, { ok: true }>): LineChartOption {
  return {
    color,
    tooltip: { trigger: "axis" },
    grid: { left: 24, right: 24, top: 24, bottom: 24, containLabel: true },
    xAxis: categoryAxis(built.categories),
    yAxis: valueAxis(),
    series: built.series.map(toLineSeries)
  };
}

function toPieOption(color: readonly string[], built: Extract<SeriesBuild, { ok: true }>): PieChartOption {
  const slices: { name: string; value: number }[] = [];
  if (built.series.length <= 1) {
    const values = built.series[0]?.data ?? [];
    built.categories.forEach((name, index) => {
      slices.push({ name, value: values[index] ?? 0 });
    });
  } else {
    for (const series of built.series) {
      built.categories.forEach((category, index) => {
        const name = series.name === undefined ? category : `${category} ${series.name}`;
        slices.push({ name, value: series.data[index] ?? 0 });
      });
    }
  }

  return {
    color,
    tooltip: { trigger: "item" },
    series: [{
      type: "pie",
      radius: ["38%", "68%"],
      data: slices
    }]
  };
}

function toMapOption(
  mapName: string,
  roam: boolean,
  color: readonly string[],
  built: Extract<SeriesBuild, { ok: true }>
): MapChartOption {
  const values = built.series[0]?.data ?? [];
  const regions = built.categories.map((name, index) => ({
    name,
    value: values[index] ?? 0
  }));
  const numeric = regions.map((region) => region.value);
  const min = numeric.length === 0 ? 0 : Math.min(...numeric);
  const max = numeric.length === 0 ? 1 : Math.max(...numeric, min + 1);
  const ramp = color.length >= 2 ? color : ["#0f3b5c", "#1f7fb8", "#43ceff"];

  return {
    color: ramp,
    tooltip: { trigger: "item", formatter: "{b}: {c}" },
    visualMap: {
      show: false,
      min,
      max,
      left: 16,
      bottom: 16,
      text: ["高", "低"],
      calculable: true,
      inRange: { color: ramp },
      textStyle: { color: "#75bcff" }
    },
    series: [{
      type: "map",
      map: mapName,
      roam,
      data: regions,
      itemStyle: {
        areaColor: "#163a6b",
        borderColor: "#5aa7e8",
        borderWidth: 1
      },
      label: {
        show: true,
        color: "#ffffff",
        fontSize: 11
      },
      emphasis: {
        label: { color: "#ffffff" },
        itemStyle: { areaColor: "#2f6fb5" }
      }
    }]
  };
}

function categoryAxis(categories: readonly string[]): BarChartOption["xAxis"] {
  return {
    type: "category",
    data: categories,
    axisLabel: { color: "#94a3b8" },
    axisLine: { lineStyle: { color: "rgba(148, 163, 184, 0.35)" } }
  };
}

function valueAxis(): BarChartOption["yAxis"] {
  return {
    type: "value",
    axisLabel: { color: "#94a3b8" },
    splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.16)" } }
  };
}

function toLineSeries(series: BarChartSeries): LineChartSeries {
  if (series.name === undefined) {
    return { type: "line", smooth: true, data: series.data };
  }
  return { type: "line", smooth: true, data: series.data, name: series.name };
}

function buildSingleSeries(
  rows: readonly Record<string, unknown>[],
  xField: string,
  yField: string,
  label: string
): SeriesBuild {
  const categories: string[] = [];
  const values: number[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === undefined) {
      return { ok: false, message: `${label}数据项缺失` };
    }

    const category = readLabel(row[xField]);
    const value = readNumber(row[yField]);
    if (category === undefined || value === undefined) {
      return { ok: false, message: `第 ${String(index + 1)} 行缺少 ${xField} 或 ${yField}` };
    }

    categories.push(category);
    values.push(value);
  }

  return { ok: true, categories, series: [createSeries(values)] };
}

function buildGroupedSeries(
  rows: readonly Record<string, unknown>[],
  xField: string,
  yField: string,
  seriesField: string,
  label: string
): SeriesBuild {
  const categories: string[] = [];
  const categoryIndex = new Map<string, number>();
  const seriesOrder: string[] = [];
  const seriesValues = new Map<string, number[]>();

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row === undefined) {
      return { ok: false, message: `${label}数据项缺失` };
    }

    const category = readLabel(row[xField]);
    const value = readNumber(row[yField]);
    const seriesName = readLabel(row[seriesField]);
    if (category === undefined || value === undefined || seriesName === undefined) {
      return {
        ok: false,
        message: `第 ${String(index + 1)} 行缺少 ${xField}、${yField} 或 ${seriesField}`
      };
    }

    let column = categoryIndex.get(category);
    if (column === undefined) {
      column = categories.length;
      categoryIndex.set(category, column);
      categories.push(category);
      for (const existing of seriesValues.values()) {
        existing.push(0);
      }
    }

    const values = seriesValues.get(seriesName) ?? categories.map(() => 0);
    if (!seriesValues.has(seriesName)) {
      seriesValues.set(seriesName, values);
      seriesOrder.push(seriesName);
    }

    values[column] = value;
  }

  return {
    ok: true,
    categories,
    series: seriesOrder.map((name) => createSeries(seriesValues.get(name) ?? [], name))
  };
}

type SeriesBuild =
  | { readonly ok: true; readonly categories: readonly string[]; readonly series: readonly BarChartSeries[] }
  | { readonly ok: false; readonly message: string };

function createSeries(data: readonly number[], name?: string): BarChartSeries {
  const series: BarChartSeries = {
    type: "bar",
    data,
    itemStyle: { borderRadius: [4, 4, 0, 0] }
  };

  if (name === undefined) {
    return series;
  }

  return { ...series, name };
}

function readLabel(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}
