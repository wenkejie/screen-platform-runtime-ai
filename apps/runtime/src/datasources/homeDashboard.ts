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
  type DynamicEvent,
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
    name: "境外企业",
    nameCode: "overseas_enterprise",
    chartType: "pre_entry_overseas_enterprise",
    chartOrder: 2
  },
  {
    categoryName: "进境前",
    categoryCode: "pre_entry",
    name: "境外企业",
    nameCode: "overseas_enterprise",
    chartType: "pre_entry_overseas_enterprise",
    chartOrder: 3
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
    name: "木质包装",
    nameCode: "wood_packaging",
    chartType: "exit_wood_packaging",
    chartOrder: 2
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "木质包装",
    nameCode: "wood_packaging",
    chartType: "exit_wood_packaging",
    chartOrder: 3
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
    categoryName: "出境",
    categoryCode: "exit",
    name: "不合格通报",
    nameCode: "unqualified_notification",
    chartType: "exit_unqualified_notification",
    chartOrder: 2
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "不合格通报",
    nameCode: "unqualified_notification",
    chartType: "exit_unqualified_notification",
    chartOrder: 3
  },
  {
    categoryName: "出境",
    categoryCode: "exit",
    name: "不合格通报",
    nameCode: "unqualified_notification",
    chartType: "exit_unqualified_notification",
    chartOrder: 4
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
    name: "参数库",
    nameCode: "parameter",
    chartType: "one_database_parameter",
    chartOrder: 3
  },
  {
    categoryName: "一库",
    categoryCode: "one_database",
    name: "参数库",
    nameCode: "parameter",
    chartType: "one_database_parameter",
    chartOrder: 5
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
    yAxis: z.array(z.union([z.number(), z.string()])).optional(),
    zAxis: z.record(z.string(), z.array(z.number())).optional(),
    productGroup: z.array(z.string()).optional(),
    countryGroup: z.array(z.string()).optional(),
    metric: z.string().optional(),
    countField: z.string().optional(),
    chartRemark: z.string().optional(),
    labelShow: z.boolean().optional(),
    series: z.preprocess(
      (value) => {
        if (!Array.isArray(value)) {
          return value;
        }

        return value.filter(
          (item): item is Record<string, unknown> =>
            Boolean(
              item &&
                typeof item === "object" &&
                typeof (item as { name?: unknown }).name === "string" &&
                Array.isArray((item as { data?: unknown }).data)
            )
        );
      },
      z
        .array(
          z.object({
            name: z.string(),
            type: z.string().optional(),
            label: z.unknown().optional(),
            data: z.array(z.number())
          })
        )
        .optional()
    )
  })
});

export type HomeChartResponse = z.infer<typeof homeChartResponseSchema>;

export function toNumericAxis(values: readonly (number | string)[] | undefined): number[] {
  return (values ?? []).map((value) => {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : 0;
    }

    const parsed = Number(String(value).replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  });
}

/** china_map：最近签发许可证列表（后端 ChinaMapResult） */
const chinaMapLicenseItemSchema = z
  .object({
    licenseId: z.union([z.string(), z.number()]).optional(),
    code: z.union([z.string(), z.number()]).optional(),
    remark: z.union([z.string(), z.number()]).optional(),
    month: z.union([z.string(), z.number()]).optional(),
    // 兼容后续扩展字段
    applicationNo: z.union([z.string(), z.number()]).optional(),
    category: z.union([z.string(), z.number()]).optional(),
    status: z.union([z.string(), z.number()]).optional(),
    applyTime: z.union([z.string(), z.number()]).optional()
  })
  .passthrough();

const chinaMapLicenseResponseSchema = z.object({
  status: z.number(),
  message: z.string(),
  data: z.object({
    chartType: z.string(),
    categoryCode: z.string().optional(),
    categoryName: z.string().optional(),
    nameCode: z.string().optional(),
    name: z.string().optional(),
    chartRemark: z.string().optional(),
    limit: z.number().optional(),
    data: z.array(chinaMapLicenseItemSchema).optional(),
    nameValueData: z.array(z.unknown()).optional()
  })
});

function toDisplayText(value: string | number | undefined | null, fallback = "-"): string {
  if (value === undefined || value === null) {
    return fallback;
  }

  const text = String(value).trim();
  return text.length > 0 ? text : fallback;
}

export function toDynamicEventsFromChinaMapLicenses(
  payload: unknown
): readonly DynamicEvent[] {
  const parsed = chinaMapLicenseResponseSchema.safeParse(payload);

  if (!parsed.success) {
    return [];
  }

  const rows = parsed.data.data.data ?? [];

  return rows.map((item, index) => {
    const applicationNo = toDisplayText(item.applicationNo ?? item.licenseId);
    const category = toDisplayText(item.category ?? item.remark ?? item.code);
    // 接口查询的是已签发许可证；若后端后续返回 status 则优先使用
    const status = toDisplayText(item.status, "已签发");
    const applyTime = toDisplayText(item.applyTime ?? item.month);

    return {
      id: `license-${applicationNo}-${index}`,
      applicationNo,
      category,
      status,
      applyTime
    };
  });
}

export async function fetchChinaMapLicenseEvents(): Promise<readonly DynamicEvent[]> {
  const dataSource = resolveHomeDashboardDataSource();

  if (dataSource === "mock") {
    return [...dynamicEvents];
  }

  const response = await fetch(
    `${resolveHomeDashboardEndpoint()}?${new URLSearchParams({ chartType: "china_map" }).toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json"
      }
    }
  );

  if (!response.ok) {
    throw new Error(`检疫审批许可证列表请求失败：${response.status} ${response.statusText}`);
  }

  const payload: unknown = await response.json();
  return toDynamicEventsFromChinaMapLicenses(payload);
}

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

type HomeDashboardDataSource = "mock" | "api";

function readDevOverrideFromStorage(): HomeDashboardDataSource {
  const storageKey = "screen-platform.home-dashboard-data-source";
  const stored =
    typeof localStorage !== "undefined" ? localStorage.getItem(storageKey) : null;

  if (stored === "mock" || stored === "api") {
    return stored;
  }

  const configuredSource = import.meta.env.VITE_HOME_DASHBOARD_DATA_SOURCE?.trim();

  if (configuredSource === "mock" || configuredSource === "api") {
    return configuredSource;
  }

  return "mock";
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

let lastLoggedHomeDashboardDataSource: HomeDashboardDataSource | null = null;

function resolveHomeDashboardDataSource(): HomeDashboardDataSource {
  if (import.meta.env.DEV) {
    return readDevOverrideFromStorage();
  }

  const configuredSource = import.meta.env.VITE_HOME_DASHBOARD_DATA_SOURCE?.trim();

  if (configuredSource === "mock" || configuredSource === "api") {
    return configuredSource;
  }

  return "api";
}

export function isHomeDashboardUsingMock(): boolean {
  return resolveHomeDashboardDataSource() === "mock";
}

export async function fetchHomeChartResponse(
  request: HomeChartRequest
): Promise<HomeChartResponse> {
  const dataSource = resolveHomeDashboardDataSource();

  if (import.meta.env.DEV && lastLoggedHomeDashboardDataSource !== dataSource) {
    lastLoggedHomeDashboardDataSource = dataSource;
    console.log(`首页图表数据源：${dataSource}`);
  }

  if (dataSource === "mock") {
    return Promise.resolve(getMockHomeChartResponse(request));
  }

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

function getMockHomeChartResponse(request: HomeChartRequest): HomeChartResponse {
  const requestedOrder = request.chartOrder ?? 1;
  const response =
    findHomeChartResponse(request.chartType, requestedOrder) ??
    findHomeChartResponse(request.chartType, 1);

  if (response) {
    return homeChartResponseSchema.parse({
      ...response,
      data: {
        ...response.data,
        chartOrder: requestedOrder
      }
    });
  }

  return createEmptyHomeChartResponse(request.chartType, requestedOrder);
}

export function createEmptyHomeChartResponse(chartType: string, chartOrder: number): HomeChartResponse {
  const config = homeChartEndpointConfigs.find((item) => item.chartType === chartType);

  return homeChartResponseSchema.parse({
    status: 1,
    message: "暂无数据",
    data: {
      chartType,
      categoryCode: config?.categoryCode ?? "one_brain",
      categoryName: config?.categoryName ?? "未知模块",
      nameCode: config?.nameCode ?? chartType,
      name: config?.name ?? chartType,
      chartOrder,
      xAxis: [],
      yAxis: []
    }
  });
}

export function applyHomeChartResponses(
  modules: readonly DashboardModule[],
  responses: readonly HomeChartResponse[],
  options: { readonly emptyWhenMissing?: boolean } = {}
): readonly DashboardModule[] {
  const emptyWhenMissing = options.emptyWhenMissing ?? false;

  return modules.map((module) => {
    const charts = module.charts?.map((chart) => {
      const response = findResponseByModuleChart(module, chart, responses);

      if (response) {
        return responseToChart(chart, response);
      }

      return emptyWhenMissing ? createEmptyVisualizationChart(chart) : chart;
    });
    const panels = module.panels?.map((panel) => {
      const response = findResponseByModulePanel(module, panel, responses);

      if (response) {
        return responseToPanel(panel, response);
      }

      return emptyWhenMissing ? createEmptyDataPanel(panel) : panel;
    });

    return {
      ...module,
      ...(charts ? { charts } : {}),
      ...(panels ? { panels } : {})
    };
  });
}

function createEmptyVisualizationChart(chart: ModuleVisualizationChart): ModuleVisualizationChart {
  // exactOptionalPropertyTypes 下不能写 `total: undefined`，只能把字段整个剔除。
  const { total, bands, ...rest } = chart;
  void total;
  void bands;
  return { ...rest, items: [] };
}

function createEmptyDataPanel(panel: DataPanelList): DataPanelList {
  return {
    ...panel,
    items: []
  };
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
  const values = toNumericAxis(response.data.yAxis);
  const max = Math.max(...values, 1);
  const isSimpleBar = chart.mode === "bar" || chart.mode === "simple-bar";
  const bands = isSimpleBar ? undefined : response.data.series?.map((series) => series.name);

  return {
    ...chart,
    total: formatNumber(values.reduce((sum, value) => sum + value, 0)),
    ...(bands === undefined ? {} : { bands }),
    items: response.data.xAxis.map((name, index) => {
      const value = values[index] ?? 0;
      const segments = isSimpleBar
        ? undefined
        : response.data.series?.map((series) => ({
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
  if (panel.title === "智能装备") {
    return responseToBrainEquipmentPanel(panel, response);
  }

  const values = toNumericAxis(response.data.yAxis);

  return {
    ...panel,
    items: response.data.xAxis.map((label, index) => {
      const fallback = panel.items[index];

      return {
        label,
        value: formatNumber(values[index] ?? 0),
        ...(fallback?.icon ? { icon: fallback.icon } : {}),
        ...(fallback?.accent ? { accent: fallback.accent } : {}),
        ...(fallback?.title ? { title: fallback.title } : {}),
        ...(fallback?.name ? { name: fallback.name } : {}),
        ...(fallback?.desc ? { desc: fallback.desc } : {})
      };
    })
  };
}

function responseToBrainEquipmentPanel(
  panel: DataPanelList,
  response: HomeChartResponse
): DataPanelList {
  if (response.data.xAxis.length === 0) {
    return createEmptyDataPanel(panel);
  }

  const values = toNumericAxis(response.data.yAxis);
  const rows = response.data.xAxis.map((label, index) => ({
    label,
    value: values[index] ?? 0
  }));

  const looksInterleaved =
    rows.length >= 2 &&
    rows.every((item, index) =>
      index % 2 === 0 ? !item.label.includes("口岸") : item.label.includes("口岸")
    );

  if (looksInterleaved) {
    return {
      ...panel,
      layout: "cards",
      items: rows.map((item) =>
        item.label.includes("口岸")
          ? {
              label: "应用口岸数量",
              value: formatNumber(item.value),
              desc: "个",
              accent: "green" as const
            }
          : {
              label: simplifyEquipmentLabel(item.label),
              value: formatNumber(item.value),
              desc: "台",
              accent: "cyan" as const
            }
      )
    };
  }

  const equipmentOrder = ["粮食", "识别", "查验", "监测"] as const;

  const equipmentItems = rows
    .filter((item) => !item.label.includes("口岸"))
    .map((item, index) => ({
      label: simplifyEquipmentLabel(item.label),
      value: formatNumber(item.value),
      desc: "台" as const,
      accent: "cyan" as const,
      order: resolveEquipmentOrder(item.label, equipmentOrder, index)
    }))
    .sort((left, right) => left.order - right.order);

  const portItems = rows
    .filter((item) => item.label.includes("口岸"))
    .map((item, index) => ({
      label: "应用口岸数量",
      value: formatNumber(item.value),
      desc: "个" as const,
      accent: "green" as const,
      order: resolveEquipmentOrder(item.label, equipmentOrder, index)
    }))
    .sort((left, right) => left.order - right.order);

  const pairedItems: DataPanelCard[] = [];
  const pairCount = Math.max(equipmentItems.length, portItems.length);

  for (let index = 0; index < pairCount; index += 1) {
    const equipment = equipmentItems[index];
    const port = portItems[index];

    if (equipment) {
      pairedItems.push({
        label: equipment.label,
        value: equipment.value,
        desc: equipment.desc,
        accent: equipment.accent
      });
    }

    if (port) {
      pairedItems.push({
        label: port.label,
        value: port.value,
        desc: port.desc,
        accent: port.accent
      });
    }
  }

  return {
    ...panel,
    layout: "cards",
    items: pairedItems
  };
}

function resolveEquipmentOrder(
  label: string,
  keywords: readonly string[],
  fallbackIndex: number
): number {
  const matched = keywords.findIndex((keyword) => label.includes(keyword));
  return matched >= 0 ? matched : fallbackIndex;
}

function simplifyEquipmentLabel(label: string): string {
  return label
    .replace(/数量$/u, "")
    .replace(/类设备$/u, "设备")
    .replace(/自动抽采样设备$/u, "抽采样设备")
    .replace(/粮食自动抽采样设备/u, "粮食抽采样设备")
    .trim();
}

function buildHomeChartResponses(): readonly HomeChartResponse[] {
  const sourceModules = [...leftModules, ...rightModules];
  const responses = homeChartEndpointConfigs.map((config) => {
    const chart = findChartByConfig(sourceModules, config);
    const panel = findPanelByConfig(sourceModules, config);
    const data = chart
      ? chartToResponseData(config, chart)
      : panelToResponseData(config, panel);

    return homeChartResponseSchema.parse({
      status: 1,
      message: "成功",
      data: {
        ...data,
        ...getWoodPackagingMockOverride(config),
        ...getOverseasEnterpriseTableMockOverride(config),
        ...getOverseasEnterpriseTrendMockOverride(config),
        ...getParameterDetailMockOverride(config),
        ...getParameterTableMockOverride(config),
        ...getUnqualifiedNotificationMockOverride(config),
        chartOrder: config.chartOrder
      }
    });
  });

  return responses;
}

function getWoodPackagingMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "exit_wood_packaging" || config.chartOrder !== 3) {
    return undefined;
  }

  // 已审核合格木质包装件数：直属海关前十
  const items = [
    { name: "上海海关", value: 2800 },
    { name: "深圳海关", value: 2200 },
    { name: "广州海关", value: 1900 },
    { name: "青岛海关", value: 1600 },
    { name: "宁波海关", value: 1400 },
    { name: "天津海关", value: 1300 },
    { name: "大连海关", value: 1200 },
    { name: "厦门海关", value: 1100 },
    { name: "拱北海关", value: 1000 },
    { name: "黄埔海关", value: 900 }
  ] as const;

  return {
    metric: "已审核合格木质包装件数",
    chartRemark: "按直属海关统计已审核合格木质包装件数（前10）",
    xAxis: items.map((item) => item.name),
    yAxis: items.map((item) => item.value)
  };
}

function getUnqualifiedNotificationMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "exit_unqualified_notification") {
    return undefined;
  }

  const plantItems = [
    { name: "美国", value: 15 },
    { name: "欧盟", value: 12 },
    { name: "日本", value: 10 },
    { name: "韩国", value: 8 },
    { name: "澳大利亚", value: 6 },
    { name: "加拿大", value: 5 },
    { name: "新西兰", value: 4 },
    { name: "俄罗斯", value: 3 }
  ] as const;

  const animalItems = [
    { name: "美国", value: 10 },
    { name: "欧盟", value: 8 },
    { name: "日本", value: 6 },
    { name: "韩国", value: 5 },
    { name: "澳大利亚", value: 4 },
    { name: "加拿大", value: 3 },
    { name: "新西兰", value: 2 },
    { name: "俄罗斯", value: 1 }
  ] as const;

  const returnedGoodsItems = [
    { name: "美国", value: 8 },
    { name: "欧盟", value: 6 },
    { name: "日本", value: 4 },
    { name: "韩国", value: 3 },
    { name: "澳大利亚", value: 2 },
    { name: "加拿大", value: 2 },
    { name: "新西兰", value: 1 },
    { name: "俄罗斯", value: 1 }
  ] as const;

  if (config.chartOrder === 2) {
    return {
      metric: "批次数量",
      chartRemark: "按来源国家（地区）统计批次数量",
      xAxis: plantItems.map((item) => item.name),
      yAxis: plantItems.map((item) => item.value)
    };
  }

  if (config.chartOrder === 3) {
    return {
      metric: "批次数量",
      chartRemark: "按来源国家（地区）统计批次数量",
      xAxis: animalItems.map((item) => item.name),
      yAxis: animalItems.map((item) => item.value)
    };
  }

  if (config.chartOrder === 4) {
    return {
      metric: "批次数量",
      chartRemark: "按来源国家（地区）统计退运货物批次数量",
      xAxis: returnedGoodsItems.map((item) => item.name),
      yAxis: returnedGoodsItems.map((item) => item.value)
    };
  }

  return undefined;
}

function getOverseasEnterpriseTableMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "pre_entry_overseas_enterprise" || config.chartOrder !== 2) {
    return undefined;
  }

  const products = [
    "按照传统既是食品又是中药材的物质",
    "烟叶",
    "饲料添加剂及动物源性饲料【含宠物食品】",
    "陆生动物及其遗传物质（不含禽鸟类）",
    "植物种苗",
    "水生动物及遗传物质",
    "粮食（含杂粮、杂豆、油料）"
  ] as const;

  const zAxis: Record<string, number[]> = {
    俄罗斯联邦: [300_009, 4, 0, 0, 0, 0, 1],
    美国: [0, 0, 0, 1_065, 0, 0, 0],
    印度: [0, 0, 0, 0, 0, 1, 0],
    马来西亚: [0, 0, 1, 0, 0, 1_409, 0],
    土耳其: [0, 0, 0, 0, 1, 0, 0],
    图瓦卢: [0, 0, 0, 0, 1, 0, 1]
  };

  return {
    chartRemark: "境外企业详细数据（国家 × 产品）",
    xAxis: [...products],
    yAxis: Object.keys(zAxis),
    zAxis
  };
}

function getOverseasEnterpriseTrendMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "pre_entry_overseas_enterprise") {
    return undefined;
  }

  if (config.chartOrder === 3) {
    const months = [
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08"
    ] as const;
    const productGroup = [
      "陆生动物及其遗传物质（不含禽鸟类）",
      "按照传统既是食品又是中药材的物质",
      "水生动物及遗传物质"
    ] as const;
    const countryGroup = ["马来西亚", "美国", "俄罗斯联邦"] as const;

    return {
      xAxis: [...months],
      productGroup: [...productGroup],
      countryGroup: [...countryGroup],
      series: [
        {
          name: productGroup[0],
          type: "bar",
          data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
        },
        {
          name: productGroup[1],
          type: "bar",
          data: [0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0]
        },
        {
          name: productGroup[2],
          type: "bar",
          data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
        },
        {
          name: countryGroup[0],
          type: "bar",
          data: [12, 15, 11, 14, 18, 16, 13, 17, 15, 14, 16, 19]
        },
        {
          name: countryGroup[1],
          type: "bar",
          data: [88, 92, 85, 90, 95, 91, 87, 93, 89, 86, 94, 98]
        },
        {
          name: countryGroup[2],
          type: "bar",
          data: [188, 168, 174, 162, 186, 190, 182, 175, 169, 178, 184, 191]
        }
      ]
    };
  }

  return undefined;
}

function getParameterDetailMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "one_database_parameter" || config.chartOrder !== 3) {
    return undefined;
  }

  return {
    metric: "参数量",
    chartRemark: "代码参数量与规则参数量",
    xAxis: ["代码参数量", "规则参数量"],
    yAxis: [32_580, 28_740]
  };
}

function getParameterTableMockOverride(
  config: HomeChartEndpointConfig
): Partial<HomeChartResponse["data"]> | undefined {
  if (config.chartType !== "one_database_parameter" || config.chartOrder !== 5) {
    return undefined;
  }

  return {
    metric: "参数表单数量",
    chartRemark: "代码参数表单数量与规则参数表单数量",
    xAxis: ["代码参数表单数量", "规则参数表单数量"],
    yAxis: [45, 38]
  };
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
  const bands = collectChartBandNames(chart);

  return {
    ...config,
    xAxis: chart.items.map((item) => item.name),
    yAxis: chart.items.map((item) => parseNumericValue(item.value)),
    ...(bands.length > 0 ? { series: buildSeries(bands, chart.items) } : {})
  };
}

function collectChartBandNames(chart: ModuleVisualizationChart): string[] {
  const seen = new Set<string>();
  const names: string[] = [];

  const append = (name: string) => {
    if (!name || seen.has(name)) {
      return;
    }

    seen.add(name);
    names.push(name);
  };

  for (const name of chart.bands ?? []) {
    append(name);
  }

  for (const item of chart.items) {
    for (const segment of item.segments ?? []) {
      append(segment.name);
    }
  }

  return names;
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
