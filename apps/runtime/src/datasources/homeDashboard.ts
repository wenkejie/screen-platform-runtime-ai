import { z } from "zod";
import {
  centerStats,
  dynamicEvents,
  leftModules,
  rightModules,
  type ChartItem,
  type DashboardModule,
  type DataPanelCard,
  type DataPanelList,
  type ModuleVisualizationChart
} from "../mock/home";

export const homeDashboardProxyEndpoint = "/rest/large-screen/home";
export const homeDashboardDirectEndpoint = "http://localhost:16010/kpil/rest/large-screen/home";
export const homeDashboardRequestPath = "/rest/large-screen/home";

export type HomeCategoryCode =
  | "pre_entry"
  | "entry"
  | "post_entry"
  | "exit"
  | "comprehensive"
  | "one_database"
  | "one_brain"
  | "china_map";

export interface HomeChartEndpointConfig {
  readonly categoryName: string;
  readonly categoryCode: HomeCategoryCode;
  readonly name: string;
  readonly nameCode: string;
  readonly chartType: string;
  readonly chartOrder: number;
  readonly remarks?: string;
}

export const homeChartEndpointConfigs = [
  {
    categoryName: "进境前",
    categoryCode: "pre_entry",
    name: "风险评估和准入",
    nameCode: "risk_assessment_access",
    chartType: "pre_entry_risk_assessment_access",
    chartOrder: 1
  },
  {
    categoryName: "进境前",
    categoryCode: "pre_entry",
    name: "境外企业",
    nameCode: "overseas_enterprise",
    chartType: "pre_entry_overseas_enterprise",
    chartOrder: 1
  },
  {
    categoryName: "进境前",
    categoryCode: "pre_entry",
    name: "境外预检",
    nameCode: "overseas_pre_inspection",
    chartType: "pre_entry_overseas_pre_inspection",
    chartOrder: 1
  },
  {
    categoryName: "进境前",
    categoryCode: "pre_entry",
    name: "检疫审批",
    nameCode: "quarantine_approval",
    chartType: "pre_entry_quarantine_approval",
    chartOrder: 1
  },
  {
    categoryName: "进境时",
    categoryCode: "entry",
    name: "初筛鉴定",
    nameCode: "primary_identification",
    chartType: "entry_primary_identification",
    chartOrder: 1
  },
  {
    categoryName: "进境时",
    categoryCode: "entry",
    name: "疫情截获",
    nameCode: "epidemic_interception",
    chartType: "entry_epidemic_interception",
    chartOrder: 1
  },
  {
    categoryName: "进境时",
    categoryCode: "entry",
    name: "除害处理",
    nameCode: "disinfection_treatment",
    chartType: "entry_disinfection_treatment",
    chartOrder: 1
  },
  {
    categoryName: "进境后",
    categoryCode: "post_entry",
    name: "粮食",
    nameCode: "grain",
    chartType: "post_entry_grain",
    chartOrder: 1,
    remarks: "外网没法测试"
  },
  {
    categoryName: "进境后",
    categoryCode: "post_entry",
    name: "进口农产品",
    nameCode: "imported_agricultural_products",
    chartType: "post_entry_imported_agricultural_products",
    chartOrder: 1
  },
  {
    categoryName: "进境后",
    categoryCode: "post_entry",
    name: "种苗",
    nameCode: "seedlings",
    chartType: "post_entry_seedlings",
    chartOrder: 1,
    remarks: "外网没法测试"
  },
  {
    categoryName: "进境后",
    categoryCode: "post_entry",
    name: "隔离检疫",
    nameCode: "isolation_quarantine",
    chartType: "post_entry_isolation_quarantine",
    chartOrder: 1
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "出口农产品",
    nameCode: "export_agricultural_products",
    chartType: "exit_export_agricultural_products",
    chartOrder: 1
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "木质包装",
    nameCode: "wood_packaging",
    chartType: "exit_wood_packaging",
    chartOrder: 1
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "伴侣动物",
    nameCode: "companion_animal",
    chartType: "exit_companion_animal",
    chartOrder: 1
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "不合格通报",
    nameCode: "unqualified_notification",
    chartType: "exit_unqualified_notification",
    chartOrder: 1
  },
  {
    categoryName: "综合",
    categoryCode: "comprehensive",
    name: "人员资质",
    nameCode: "personnel_qualification",
    chartType: "comprehensive_personnel_qualification",
    chartOrder: 1
  },
  {
    categoryName: "综合",
    categoryCode: "comprehensive",
    name: "境内企业",
    nameCode: "domestic_enterprise",
    chartType: "comprehensive_domestic_enterprise",
    chartOrder: 1
  },
  {
    categoryName: "综合",
    categoryCode: "comprehensive",
    name: "隔离场",
    nameCode: "isolation_site",
    chartType: "comprehensive_isolation_site",
    chartOrder: 1
  },
  {
    categoryName: "综合",
    categoryCode: "comprehensive",
    name: "有害生物",
    nameCode: "pest",
    chartType: "comprehensive_pest",
    chartOrder: 1
  },
  {
    categoryName: "一库",
    categoryCode: "one_database",
    name: "参数库",
    nameCode: "parameter",
    chartType: "one_database_parameter",
    chartOrder: 1
  },
  {
    categoryName: "一库",
    categoryCode: "one_database",
    name: "知识库",
    nameCode: "knowledge_base",
    chartType: "one_database_knowledge_base",
    chartOrder: 1
  },
  {
    categoryName: "一脑",
    categoryCode: "one_brain",
    name: "智能模型",
    nameCode: "intelligent_model",
    chartType: "one_brain_intelligent_model",
    chartOrder: 1
  },
  {
    categoryName: "一脑",
    categoryCode: "one_brain",
    name: "智能装备",
    nameCode: "intelligent_equipment",
    chartType: "one_brain_intelligent_equipment",
    chartOrder: 1
  },
  {
    categoryName: "中间中国地图",
    categoryCode: "china_map",
    name: "中国地图",
    nameCode: "china_map",
    chartType: "china_map",
    chartOrder: 1
  }
] as const satisfies readonly HomeChartEndpointConfig[];

export const homeChartResponseSchema = z.object({
  status: z.number(),
  message: z.string(),
  data: z.object({
    chartType: z.string(),
    categoryCode: z.string(),
    categoryName: z.string(),
    nameCode: z.string(),
    name: z.string(),
    chartOrder: z.number().int().positive().optional(),
    xAxis: z.array(z.string()),
    yAxis: z.array(z.number()),
    metric: z.string().optional(),
    countField: z.string().optional(),
    chartRemark: z.string().optional(),
    labelShow: z.boolean().optional(),
    series: z
      .array(
        z.object({
          name: z.string(),
          type: z.string().optional(),
          label: z.unknown().optional(),
          data: z.array(z.number())
        })
      )
      .optional()
  })
});

export type HomeChartResponse = z.infer<typeof homeChartResponseSchema>;

export interface HomeDashboardData {
  readonly endpoint: string;
  readonly chartResponses: readonly HomeChartResponse[];
  readonly leftModules: readonly DashboardModule[];
  readonly rightModules: readonly DashboardModule[];
  readonly centerStats: typeof centerStats;
  readonly dynamicEvents: typeof dynamicEvents;
}

export interface HomeChartRequest {
  readonly chartType: string;
  readonly chartOrder?: number;
  readonly timeRange?: string;
  readonly regionCode?: string;
}

function resolveHomeDashboardEndpoint(): string {
  const configuredEndpoint = import.meta.env.VITE_HOME_DASHBOARD_ENDPOINT?.trim();

  if (!configuredEndpoint) {
    return homeDashboardProxyEndpoint;
  }

  if (configuredEndpoint.includes(homeDashboardRequestPath)) {
    return configuredEndpoint;
  }

  return `${configuredEndpoint.replace(/\/+$/, "")}${homeDashboardRequestPath}`;
}

export async function fetchHomeChartResponse(
  request: HomeChartRequest
): Promise<HomeChartResponse> {
  const params = new URLSearchParams({
    chartType: request.chartType
  });

  if (request.chartOrder && request.chartOrder !== 1) {
    params.set("chartOrder", String(request.chartOrder));
  }

  const response = await fetch(`${resolveHomeDashboardEndpoint()}?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`首页图表请求失败：${response.status} ${response.statusText}`);
  }

  const payload: unknown = await response.json();
  const parsed = homeChartResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error(`首页图表返回结构不符合预期：${request.chartType}`);
  }

  return parsed.data;
}

export const defaultHomeDashboardData: HomeDashboardData = {
  endpoint: resolveHomeDashboardEndpoint(),
  chartResponses: buildHomeChartResponses(),
  leftModules,
  rightModules,
  centerStats,
  dynamicEvents
};

export function getHomeChartResponse(request: HomeChartRequest): HomeChartResponse {
  const response = findHomeChartResponse(request.chartType, request.chartOrder ?? 1);

  if (!response) {
    throw new Error(`Home chart response is not configured: ${request.chartType}`);
  }

  return homeChartResponseSchema.parse(response);
}

export function applyHomeChartResponses(
  modules: readonly DashboardModule[],
  responses: readonly HomeChartResponse[]
): readonly DashboardModule[] {
  return modules.map((module) => {
    const charts = module.charts?.map((chart) => {
      const response = findResponseByModuleChart(module, chart, responses);
      return response ? responseToChart(chart, response) : chart;
    });
    const panels = module.panels?.map((panel) => {
      const response = findResponseByModulePanel(module, panel, responses);
      return response ? responseToPanel(panel, response) : panel;
    });

    return {
      ...module,
      ...(charts ? { charts } : {}),
      ...(panels ? { panels } : {})
    };
  });
}

export function findHomeChartResponse(chartType: string, chartOrder = 1): HomeChartResponse | undefined {
  return defaultHomeDashboardData.chartResponses.find(
    (response) =>
      response.data.chartType === chartType && (response.data.chartOrder ?? 1) === chartOrder
  );
}

function findResponseByModuleChart(
  module: DashboardModule,
  chart: ModuleVisualizationChart,
  responses: readonly HomeChartResponse[]
): HomeChartResponse | undefined {
  return responses.find((response) => {
    const config = findEndpointConfig(response.data.chartType, response.data.chartOrder ?? 1);
    return config?.categoryName === module.title && config.name === chart.title;
  });
}

function findResponseByModulePanel(
  module: DashboardModule,
  panel: DataPanelList,
  responses: readonly HomeChartResponse[]
): HomeChartResponse | undefined {
  return responses.find((response) => {
    const config = findEndpointConfig(response.data.chartType, response.data.chartOrder ?? 1);
    return config?.categoryName === module.title && config.name === panel.title;
  });
}

function findEndpointConfig(chartType: string, chartOrder: number): HomeChartEndpointConfig | undefined {
  return homeChartEndpointConfigs.find(
    (config) => config.chartType === chartType && config.chartOrder === chartOrder
  );
}

function responseToChart(
  chart: ModuleVisualizationChart,
  response: HomeChartResponse
): ModuleVisualizationChart {
  const values = response.data.yAxis;
  const max = Math.max(...values, 1);
  const bands = response.data.series?.map((series) => series.name) ?? chart.bands;

  return {
    ...chart,
    total: formatNumber(values.reduce((sum, value) => sum + value, 0)),
    ...(bands ? { bands } : {}),
    items: response.data.xAxis.map((name, index) => {
      const value = values[index] ?? 0;
      const segments = response.data.series?.map((series) => ({
        name: series.name,
        value: series.data[index] ?? 0
      }));

      return {
        name,
        value: formatNumber(value),
        percent: Math.max(8, Math.round((value / max) * 100)),
        ...(segments ? { segments } : {})
      };
    })
  };
}

function responseToPanel(panel: DataPanelList, response: HomeChartResponse): DataPanelList {
  return {
    ...panel,
    items: response.data.xAxis.map((label, index) => ({
      label,
      value: formatNumber(response.data.yAxis[index] ?? 0)
    }))
  };
}

function buildHomeChartResponses(): readonly HomeChartResponse[] {
  const sourceModules = [...leftModules, ...rightModules];
  const responses = homeChartEndpointConfigs.map((config) => {
    const chart = findChartByConfig(sourceModules, config);
    const panel = findPanelByConfig(sourceModules, config);
    const data = chart ? chartToResponseData(config, chart) : panelToResponseData(config, panel);

    return homeChartResponseSchema.parse({
      status: 1,
      message: "成功",
      data: {
        ...data,
        chartOrder: config.chartOrder
      }
    });
  });

  return responses;
}

function findChartByConfig(
  modules: readonly DashboardModule[],
  config: HomeChartEndpointConfig
): ModuleVisualizationChart | undefined {
  const module = modules.find((item) => item.title === config.categoryName);
  return module?.charts?.find((chart) => chart.title === config.name);
}

function findPanelByConfig(
  modules: readonly DashboardModule[],
  config: HomeChartEndpointConfig
): DataPanelList | undefined {
  const module = modules.find((item) => item.title === config.categoryName);
  return module?.panels?.find((panel) => panel.title === config.name);
}

function chartToResponseData(
  config: HomeChartEndpointConfig,
  chart: ModuleVisualizationChart
): HomeChartResponse["data"] {
  return {
    ...config,
    xAxis: chart.items.map((item) => item.name),
    yAxis: chart.items.map((item) => parseNumericValue(item.value)),
    ...(chart.bands ? { series: buildSeries(chart.bands, chart.items) } : {})
  };
}

function panelToResponseData(
  config: HomeChartEndpointConfig,
  panel: DataPanelList | undefined
): HomeChartResponse["data"] {
  const items = panel?.items ?? [];

  return {
    ...config,
    xAxis: items.map((item) => item.label),
    yAxis: items.map((item) => parsePanelValue(item))
  };
}

function buildSeries(
  bands: readonly string[],
  items: readonly ChartItem[]
): { readonly name: string; readonly data: number[] }[] {
  return bands.map((band) => ({
    name: band,
    data: items.map((item) => item.segments?.find((segment) => segment.name === band)?.value ?? 0)
  }));
}

function parsePanelValue(item: DataPanelCard): number {
  return parseNumericValue(`${item.value}${item.desc ?? ""}`);
}

function parseNumericValue(value: string): number {
  const match = value.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) {
    return 0;
  }

  const normalized = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(normalized) ? normalized : 0;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}
