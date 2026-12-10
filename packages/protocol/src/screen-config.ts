import { z } from "zod";
import {
  formatDiagnosticPath,
  type ProtocolDiagnostic
} from "./diagnostics";

export const SCREEN_SCHEMA_VERSION = "1.0.0";

const idSchema = z.string().min(1, "标识不能为空");
const positiveSize = z.number().positive("宽高必须为正数");
const coordinate = z.number().finite("坐标必须是有限数字");

const jsonSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema)
  ])
);

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

const layoutSchema = z
  .object({
    x: coordinate,
    y: coordinate,
    width: positiveSize,
    height: positiveSize,
    zIndex: z.number().int("zIndex 必须是整数")
  })
  .strict();

const textWidgetSchema = z
  .object({
    id: idSchema,
    type: z.literal("builtin.text"),
    name: z.string().min(1).optional(),
    layout: layoutSchema,
    props: z
      .object({
        content: z.string().min(1, "文本内容不能为空"),
        align: z.enum(["left", "center", "right"]).optional(),
        size: z.enum(["sm", "md", "lg", "xl"]).optional(),
        tone: z.enum(["default", "title", "section", "muted"]).optional(),
        /** 可选装饰底图，用于科技边框面板等 */
        backgroundImage: z.string().min(1).optional()
      })
      .strict()
  })
  .strict();

const kpiWidgetSchema = z
  .object({
    id: idSchema,
    type: z.literal("metric.kpi"),
    name: z.string().min(1).optional(),
    layout: layoutSchema,
    props: z
      .object({
        labelField: z.string().min(1),
        valueField: z.string().min(1),
        unitField: z.string().min(1).optional(),
        /** default=普通指标卡；hero=大号金色指标；icons=圆形图标宫格 */
        variant: z.enum(["default", "hero", "icons"]).optional()
      })
      .strict(),
    dataSourceRef: idSchema
  })
  .strict();

const chartDatasetSchema = z
  .object({
    xField: z.string().min(1),
    yField: z.string().min(1),
    seriesField: z.string().min(1).optional()
  })
  .strict();

const chartPaletteSchema = z
  .object({
    token: z.string().min(1).optional(),
    colors: z.array(z.string().min(1)).min(1).optional()
  })
  .strict();

function createChartWidgetSchema<TType extends string, TChartType extends string>(
  type: TType,
  chartType: TChartType
) {
  return z
    .object({
      id: idSchema,
      type: z.literal(type),
      name: z.string().min(1).optional(),
      layout: layoutSchema,
      props: z
        .object({
          title: z.string().min(1).optional(),
          chartType: z.literal(chartType),
          dataset: chartDatasetSchema,
          palette: chartPaletteSchema.optional(),
          // escape hatch：受控 ECharts 覆盖项，不得用其绕过 dataSourceRef 写死业务数据。
          advancedOptions: z.record(z.unknown()).optional()
        })
        .strict(),
      dataSourceRef: idSchema
    })
    .strict();
}

const chartBarWidgetSchema = createChartWidgetSchema("chart.bar", "bar");
const chartLineWidgetSchema = createChartWidgetSchema("chart.line", "line");
const chartPieWidgetSchema = createChartWidgetSchema("chart.pie", "pie");

const chartMapWidgetSchema = z
  .object({
    id: idSchema,
    type: z.literal("chart.map"),
    name: z.string().min(1).optional(),
    layout: layoutSchema,
    props: z
      .object({
        title: z.string().min(1).optional(),
        chartType: z.literal("map"),
        /** 已注册地图名，内置 china / fengqiao */
        map: z.string().min(1),
        dataset: chartDatasetSchema,
        roam: z.boolean().optional(),
        palette: chartPaletteSchema.optional(),
        advancedOptions: z.record(z.unknown()).optional()
      })
      .strict(),
    dataSourceRef: idSchema
  })
  .strict();

const tableWidgetSchema = z
  .object({
    id: idSchema,
    type: z.literal("table.basic"),
    name: z.string().min(1).optional(),
    layout: layoutSchema,
    props: z
      .object({
        columns: z
          .array(
            z
              .object({
                field: z.string().min(1),
                title: z.string().min(1)
              })
              .strict()
          )
          .min(1, "表格至少需要一列")
      })
      .strict(),
    dataSourceRef: idSchema
  })
  .strict();

const dataSourceSchema = z
  .object({
    id: idSchema,
    type: z.literal("static"),
    name: z.string().min(1).optional(),
    options: z
      .object({
        data: z.union([z.array(jsonSchema), z.record(jsonSchema)])
      })
      .strict()
  })
  .strict();

const metadataSchema = z
  .object({
    createdAt: z.string().min(1).optional(),
    updatedAt: z.string().min(1).optional(),
    createdBy: z.string().min(1).optional(),
    description: z.string().optional(),
    tags: z.array(z.string().min(1)).optional(),
    design: z
      .object({
        assetId: z.string().min(1),
        width: positiveSize,
        height: positiveSize
      })
      .strict()
      .optional()
  })
  .strict();

export const screenConfigSchema = z
  .object({
    schemaVersion: z.literal(SCREEN_SCHEMA_VERSION),
    id: idSchema,
    name: z.string().min(1, "名称不能为空"),
    viewport: z
      .object({
        width: positiveSize,
        height: positiveSize,
        scaleMode: z.enum(["fit", "fill", "stretch", "none"]),
        background: z
          .object({
            color: z.string().min(1).optional(),
            image: z.string().min(1).optional()
          })
          .strict()
          .optional()
      })
      .strict(),
    theme: z
      .object({
        id: idSchema,
        tokens: z.record(z.string()).optional()
      })
      .strict(),
    dataSources: z.array(dataSourceSchema),
    widgets: z.array(z.discriminatedUnion("type", [
      textWidgetSchema,
      kpiWidgetSchema,
      chartBarWidgetSchema,
      chartLineWidgetSchema,
      chartPieWidgetSchema,
      chartMapWidgetSchema,
      tableWidgetSchema
    ])).min(1, "至少需要一个组件"),
    interactions: z.array(z.never()),
    metadata: metadataSchema.optional().default({})
  })
  .strict();

export type ScreenConfig = z.output<typeof screenConfigSchema>;
export type WidgetInstanceConfig = ScreenConfig["widgets"][number];
export type TextWidgetConfig = Extract<WidgetInstanceConfig, { type: "builtin.text" }>;
export type KpiWidgetConfig = Extract<WidgetInstanceConfig, { type: "metric.kpi" }>;
export type ChartBarWidgetConfig = Extract<WidgetInstanceConfig, { type: "chart.bar" }>;
export type ChartLineWidgetConfig = Extract<WidgetInstanceConfig, { type: "chart.line" }>;
export type ChartPieWidgetConfig = Extract<WidgetInstanceConfig, { type: "chart.pie" }>;
export type ChartMapWidgetConfig = Extract<WidgetInstanceConfig, { type: "chart.map" }>;
export type ChartCartesianWidgetConfig =
  | ChartBarWidgetConfig
  | ChartLineWidgetConfig
  | ChartPieWidgetConfig;
export type ChartWidgetConfig = ChartCartesianWidgetConfig | ChartMapWidgetConfig;
export type TableWidgetConfig = Extract<WidgetInstanceConfig, { type: "table.basic" }>;
export type DataSourceConfig = ScreenConfig["dataSources"][number];

export type ParseScreenResult =
  | { readonly ok: true; readonly config: ScreenConfig }
  | { readonly ok: false; readonly diagnostics: readonly ProtocolDiagnostic[] };

export function parseScreenConfig(input: unknown): ParseScreenResult {
  const parsed = screenConfigSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      diagnostics: parsed.error.issues.map(mapIssue)
    };
  }

  return { ok: true, config: parsed.data };
}

function mapIssue(issue: z.ZodIssue): ProtocolDiagnostic {
  const path = formatDiagnosticPath(issue.path);
  const head = issue.path[0];
  const tail = issue.path[issue.path.length - 1];

  if (head === "schemaVersion") {
    return {
      code: "SCHEMA_VERSION_UNSUPPORTED",
      path,
      message: `不支持的 schemaVersion，当前版本为 ${SCREEN_SCHEMA_VERSION}`
    };
  }

  if (
    (issue.code === "invalid_union_discriminator" || issue.code === "invalid_literal") &&
    tail === "type"
  ) {
    if (issue.path.includes("dataSources")) {
      return {
        code: "DATASOURCE_TYPE_UNKNOWN",
        path,
        message: "数据源类型无法识别"
      };
    }

    return {
      code: "WIDGET_TYPE_UNKNOWN",
      path,
      message: "组件类型无法识别"
    };
  }

  if (
    issue.code === "too_small" &&
    issue.type === "number" &&
    (tail === "width" || tail === "height")
  ) {
    return {
      code: "SIZE_INVALID",
      path,
      message: "宽高必须为正数"
    };
  }

  return {
    code: "SCHEMA_INVALID",
    path,
    message: issue.message
  };
}
