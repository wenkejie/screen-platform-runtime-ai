<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import EChartPanel from "../components/EChartPanel.vue";
import {
  fetchHomeChartResponse,
  toNumericAxis,
  type HomeChartResponse
} from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";
import { wrapTableHeaderLabel } from "../utils/tableHeader";

type TabKey = "风险评估和准入" | "境外企业" | "境外预检" | "检疫审批";
type EnterpriseDimensionGroup = "国家" | "产品种类";
type EnterpriseDimensionOption = {
  readonly group: EnterpriseDimensionGroup;
  readonly name: string;
};
type MetricAccent = "cyan" | "green" | "blue" | "yellow";
type RiskMetricCard = {
  readonly title: string;
  readonly value: string;
  readonly desc: string;
  readonly accent: MetricAccent;
};

const tabs = ["风险评估和准入", "境外企业", "境外预检", "检疫审批"] as const;
const activeTab = ref<TabKey>("风险评估和准入");
const selectedEnterpriseDimension = ref("");
const riskResponse = ref<HomeChartResponse | null>(null);
const enterpriseTableResponse = ref<HomeChartResponse | null>(null);
const enterpriseTrendResponse = ref<HomeChartResponse | null>(null);
const quarantineCustomsResponse = ref<HomeChartResponse | null>(null);
const quarantineTypeResponse = ref<HomeChartResponse | null>(null);
const riskResponseHasError = ref(false);
const enterpriseTableResponseHasError = ref(false);
const enterpriseTrendResponseHasError = ref(false);
const quarantineCustomsResponseHasError = ref(false);
const quarantineTypeResponseHasError = ref(false);
const preInspectionRequested = ref(false);
const loadedTabs = new Set<TabKey>();

const riskChart = {
  title: "风险分析类型任务数量",
  subtitle: "按风险分析类型统计任务数量",
  mode: "bar" as const,
  xLabel: "风险分析类型",
  yLabel: "任务数量",
  barMaxWidth: 56,
  fontSize: 16,
  items: [
    { name: "疫情解禁风险分析", value: "12", percent: 100 },
    { name: "植物疫情风险分析", value: "8", percent: 67 },
    { name: "农产品准入风险分析", value: "5", percent: 42 },
    { name: "农产品出口风险分析", value: "5", percent: 42 }
  ]
};

const enterpriseTableColumns = computed(() => {
  const products = enterpriseTableResponse.value?.data.xAxis;

  if (products && products.length > 0) {
    return ["国家", ...products];
  }

  return [
    "国家",
    "农产品",
    "水产品",
    "畜禽产品",
    "林产品",
    "矿产品",
    "化工产品",
    "机械产品",
    "其他产品"
  ];
});

const fallbackEnterpriseRows = [
  ["美国", "85", "30", "10", "15", "8", "20", "35", "12"],
  ["加拿大", "60", "27", "0", "22", "15", "10", "20", "8"],
  ["澳大利亚", "45", "0", "20", "18", "25", "5", "15", "6"],
  ["新西兰", "30", "15", "0", "10", "3", "2", "8", "4"],
  ["巴西", "112", "0", "0", "30", "12", "8", "15", "10"],
  ["阿根廷", "78", "0", "0", "25", "8", "5", "12", "6"],
  ["智利", "40", "16", "0", "18", "20", "6", "10", "5"],
  ["泰国", "65", "27", "0", "12", "5", "15", "25", "10"]
] as const;

const enterpriseRows = computed(() => {
  if (enterpriseTableResponseHasError.value) {
    return fallbackEnterpriseRows.map((row) => [...row]);
  }

  if (!enterpriseTableResponse.value) {
    return [];
  }

  return responseToEnterpriseRows(enterpriseTableResponse.value);
});

const hasEnterpriseTableData = computed(() => enterpriseRows.value.length > 0);

const fallbackEnterpriseDimensionOptions: readonly EnterpriseDimensionOption[] = [
  { group: "国家", name: "马来西亚" },
  { group: "国家", name: "美国" },
  { group: "国家", name: "俄罗斯联邦" },
  { group: "产品种类", name: "陆生动物及其遗传物质（不含禽鸟类）" },
  { group: "产品种类", name: "按照传统既是食品又是中药材的物质" },
  { group: "产品种类", name: "水生动物及遗传物质" }
];

const fallbackEnterpriseTrendMonths = [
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

const enterpriseDimensionOptions = computed<readonly EnterpriseDimensionOption[]>(() => {
  if (enterpriseTrendResponseHasError.value) {
    return fallbackEnterpriseDimensionOptions;
  }

  const data = enterpriseTrendResponse.value?.data;
  if (!data) {
    return [];
  }

  const countries = (data.countryGroup ?? []).map((name) => ({
    group: "国家" as const,
    name
  }));
  const products = (data.productGroup ?? []).map((name) => ({
    group: "产品种类" as const,
    name
  }));

  return [...countries, ...products];
});

const enterpriseCountryDimensions = computed(() =>
  enterpriseDimensionOptions.value.filter((item) => item.group === "国家")
);

const enterpriseProductDimensions = computed(() =>
  enterpriseDimensionOptions.value.filter((item) => item.group === "产品种类")
);

const activeEnterpriseDimension = computed(() => {
  const options = enterpriseDimensionOptions.value;
  if (options.length === 0) {
    return "";
  }

  if (options.some((item) => item.name === selectedEnterpriseDimension.value)) {
    return selectedEnterpriseDimension.value;
  }

  return options[0]?.name ?? "";
});

const preInspectionChart = {
  title: "境外预检：567",
  subtitle: "待下任务书",
  mode: "bar" as const,
  xLabel: "月份",
  yLabel: "待下任务书",
  items: [
    { name: "1月", value: "100", percent: 29 },
    { name: "2月", value: "150", percent: 43 },
    { name: "3月", value: "200", percent: 57 },
    { name: "4月", value: "250", percent: 71 },
    { name: "5月", value: "300", percent: 86 },
    { name: "6月", value: "350", percent: 100 }
  ]
};

const quarantineApprovalLeftChart = {
  title: "许可证各受理海关（前10）分布情况",
  subtitle: "",
  mode: "pie" as const,
  xLabel: "受理海关",
  yLabel: "数量",
  items: [
    { name: "上海海关", value: "85", percent: 100 },
    { name: "深圳海关", value: "70", percent: 82 },
    { name: "广州海关", value: "62", percent: 73 },
    { name: "青岛海关", value: "55", percent: 65 },
    { name: "宁波海关", value: "48", percent: 56 },
    { name: "天津海关", value: "42", percent: 49 },
    { name: "大连海关", value: "36", percent: 42 },
    { name: "厦门海关", value: "30", percent: 35 },
    { name: "拱北海关", value: "26", percent: 31 },
    { name: "黄埔海关", value: "20", percent: 24 }
  ]
};

const quarantineApprovalRightChart = {
  title: "许可证各业务类别分布情况",
  subtitle: "",
  mode: "pie" as const,
  xLabel: "业务类别",
  yLabel: "数量",
  items: [
    { name: "陆生动物", value: "36", percent: 36 },
    { name: "水生动物", value: "28", percent: 28 },
    { name: "非食用动物", value: "22", percent: 22 },
    { name: "动物遗传物质", value: "14", percent: 14 }
  ]
};

function setActiveTab(tab: string) {
  activeTab.value = tab as TabKey;
  void loadActiveTabData(activeTab.value);
}

function setEnterpriseDimension(name: string) {
  selectedEnterpriseDimension.value = name;
}

const effectiveRiskChart = computed(() => {
  if (!riskResponseHasError.value && riskResponse.value) {
    return responseToChart(riskChart, riskResponse.value, {
      title: "风险分析类型任务数量",
      subtitle: riskResponse.value.data.series?.[0]?.name ?? "按风险分析类型统计任务数量",
      mode: "bar"
    });
  }

  return riskResponseHasError.value ? riskChart : createEmptyChart(riskChart);
});

const effectiveRiskDetailCards = computed(() => {
  if (!riskResponseHasError.value && riskResponse.value) {
    return responseToMetricCards(riskResponse.value);
  }

  return riskResponseHasError.value ? fallbackRiskDetailCards : [];
});

const enterpriseChart = computed(() => {
  const dimension = activeEnterpriseDimension.value;
  const response = enterpriseTrendResponse.value;
  const months =
    !enterpriseTrendResponseHasError.value && response && response.data.xAxis.length > 0
      ? response.data.xAxis
      : [...fallbackEnterpriseTrendMonths];

  const selectedValues = resolveEnterpriseSeriesData(
    enterpriseTrendResponseHasError.value ? null : response,
    dimension,
    months.length
  );
  const max = Math.max(...selectedValues, 1);

  return {
    title: "境外企业数量趋势分析",
    subtitle: dimension ? `数据维度：${dimension}` : "数据维度",
    mode: "bar" as const,
    xLabel: "月份",
    yLabel: dimension || "企业数量",
    items: months.map((name, index) => {
      const value = selectedValues[index] ?? 0;

      return {
        name,
        value: formatNumber(value),
        percent: Math.max(8, Math.round((value / max) * 100))
      };
    })
  };
});

const effectivePreInspectionChart = computed(() => {
  if (!preInspectionRequested.value) {
    return createEmptyChart(preInspectionChart);
  }

  return createEmptyChart(preInspectionChart);
});

const effectiveQuarantineApprovalLeftChart = computed(() => {
  if (!quarantineCustomsResponseHasError.value && quarantineCustomsResponse.value) {
    return responseToChart(quarantineApprovalLeftChart, quarantineCustomsResponse.value, {
      title: "许可证各受理海关（前10）分布情况",
      ...(quarantineCustomsResponse.value.data.chartRemark
        ? { subtitle: quarantineCustomsResponse.value.data.chartRemark }
        : {}),
      mode: "pie"
    });
  }

  return quarantineCustomsResponseHasError.value
    ? quarantineApprovalLeftChart
    : createEmptyChart(quarantineApprovalLeftChart);
});

const effectiveQuarantineApprovalRightChart = computed(() => {
  if (!quarantineTypeResponseHasError.value && quarantineTypeResponse.value) {
    return responseToChart(quarantineApprovalRightChart, quarantineTypeResponse.value, {
      title: "许可证各业务类别分布情况",
      ...(quarantineTypeResponse.value.data.chartRemark
        ? { subtitle: quarantineTypeResponse.value.data.chartRemark }
        : {}),
      mode: "pie"
    });
  }

  return quarantineTypeResponseHasError.value
    ? quarantineApprovalRightChart
    : createEmptyChart(quarantineApprovalRightChart);
});

onMounted(() => {
  void loadActiveTabData(activeTab.value);
});

async function loadActiveTabData(tab: TabKey): Promise<void> {
  if (loadedTabs.has(tab)) {
    return;
  }

  loadedTabs.add(tab);

  if (tab === "风险评估和准入") {
    await loadRiskAssessmentAccess();
    return;
  }

  if (tab === "境外企业") {
    await loadEnterpriseCharts();
    return;
  }

  if (tab === "境外预检") {
    preInspectionRequested.value = true;
    return;
  }

  if (tab === "检疫审批") {
    await loadQuarantineApprovalCharts();
  }
}

async function loadRiskAssessmentAccess(): Promise<void> {
  const result = await Promise.allSettled([
    fetchHomeChartResponse({ chartType: "pre_entry_risk_assessment_access" })
  ]);
  const response = result[0];

  if (response.status === "fulfilled") {
    riskResponse.value = response.value;
  } else {
    riskResponseHasError.value = true;
    console.log("进境前风险评估和准入数据请求失败", response.reason);
  }
}

async function loadEnterpriseCharts(): Promise<void> {
  const [tableResult, trendResult] = await Promise.allSettled([
    fetchHomeChartResponse({
      chartType: "pre_entry_overseas_enterprise",
      chartOrder: 2
    }),
    fetchHomeChartResponse({
      chartType: "pre_entry_overseas_enterprise",
      chartOrder: 3
    })
  ]);

  if (tableResult.status === "fulfilled") {
    enterpriseTableResponse.value = tableResult.value;
  } else {
    enterpriseTableResponseHasError.value = true;
    console.log("进境前境外企业详细数据请求失败", tableResult.reason);
  }

  if (trendResult.status === "fulfilled") {
    enterpriseTrendResponse.value = trendResult.value;
    const firstDimension =
      trendResult.value.data.countryGroup?.[0] ??
      trendResult.value.data.productGroup?.[0] ??
      "";
    selectedEnterpriseDimension.value = firstDimension;
  } else {
    enterpriseTrendResponseHasError.value = true;
    selectedEnterpriseDimension.value = fallbackEnterpriseDimensionOptions[0]?.name ?? "";
    console.log("进境前境外企业趋势图数据请求失败", trendResult.reason);
  }
}

async function loadQuarantineApprovalCharts(): Promise<void> {
  const [customsResult, typeResult] = await Promise.allSettled([
    fetchHomeChartResponse({
      chartType: "pre_entry_quarantine_approval",
      chartOrder: 2
    }),
    fetchHomeChartResponse({
      chartType: "pre_entry_quarantine_approval",
      chartOrder: 3
    })
  ]);

  if (customsResult.status === "fulfilled") {
    quarantineCustomsResponse.value = customsResult.value;
  } else {
    quarantineCustomsResponseHasError.value = true;
    console.log("进境前检疫审批图表1数据请求失败", customsResult.reason);
  }

  if (typeResult.status === "fulfilled") {
    quarantineTypeResponse.value = typeResult.value;
  } else {
    quarantineTypeResponseHasError.value = true;
    console.log("进境前检疫审批图表2数据请求失败", typeResult.reason);
  }
}

function resolveEnterpriseSeriesData(
  response: HomeChartResponse | null,
  dimension: string,
  length: number
): number[] {
  if (!dimension) {
    return Array.from({ length }, () => 0);
  }

  const seriesData = response?.data.series?.find((item) => item.name === dimension)?.data;
  if (seriesData && seriesData.length > 0) {
    return Array.from({ length }, (_, index) => seriesData[index] ?? 0);
  }

  return getFallbackEnterpriseSeriesData(dimension, length);
}

function getFallbackEnterpriseSeriesData(dimension: string, length: number): number[] {
  const seed = Array.from(dimension).reduce((total, char) => total + char.charCodeAt(0), 0);
  return Array.from({ length }, (_, index) => 120 + ((seed + index * 17) % 80));
}

function responseToChart(
  fallbackChart: ModuleVisualizationChart,
  response: HomeChartResponse,
  overrides: Partial<Pick<ModuleVisualizationChart, "title" | "subtitle" | "mode">>
): ModuleVisualizationChart {
  const axisLabels =
    response.data.xAxis.length > 0
      ? response.data.xAxis
      : fallbackChart.items.map((item) => item.name);
  const seriesValues = response.data.series?.[0]?.data;
  const values =
    seriesValues && seriesValues.length > 0
      ? [...seriesValues]
      : toNumericAxis(response.data.yAxis);
  const max = Math.max(...values, 1);

  return {
    ...fallbackChart,
    ...overrides,
    yLabel: response.data.metric ?? response.data.series?.[0]?.name ?? fallbackChart.yLabel,
    items: axisLabels.map((name, index) => {
      const value = values[index] ?? 0;
      const fallbackName = fallbackChart.items[index]?.name;

      return {
        name: name.trim() || fallbackName || `${index + 1}`,
        value: formatNumber(value),
        percent: Math.max(8, Math.round((value / max) * 100))
      };
    })
  };
}

function responseToEnterpriseRows(response: HomeChartResponse): string[][] {
  const products = response.data.xAxis;
  const countries = (response.data.yAxis ?? []).map(String);
  const matrix = response.data.zAxis;

  if (products.length === 0 || countries.length === 0) {
    return [];
  }

  // chartOrder=2：yAxis=国家，xAxis=产品，zAxis[国家]=各产品数量
  if (matrix) {
    return countries.map((country) => {
      const values = matrix[country] ?? [];

      return [
        country,
        ...products.map((_, index) => formatNumber(values[index] ?? 0))
      ];
    });
  }

  const series = response.data.series ?? [];
  const numericValues = toNumericAxis(response.data.yAxis);

  if (series.length > 0) {
    return response.data.xAxis.map((country, index) => [
      country,
      ...series.map((item) => formatNumber(item.data[index] ?? 0))
    ]);
  }

  return response.data.xAxis.map((country, index) => [
    country,
    formatNumber(numericValues[index] ?? 0)
  ]);
}

function createEmptyChart(chart: ModuleVisualizationChart): ModuleVisualizationChart {
  return {
    ...chart,
    total: "0",
    items: []
  };
}

function responseToMetricCards(response: HomeChartResponse): readonly RiskMetricCard[] {
  const values = toNumericAxis(response.data.yAxis);

  return response.data.xAxis.map((title, index) => ({
    title,
    value: formatNumber(values[index] ?? 0),
    desc: response.data.series?.[0]?.name ?? "新增任务数量",
    accent: getMetricAccent(index)
  }));
}

const fallbackRiskDetailCards: readonly RiskMetricCard[] = [
  { title: "疫情解禁风险分析", value: "12", desc: "新增任务数量", accent: "cyan" },
  { title: "植物疫情风险分析", value: "8", desc: "新增任务数量", accent: "green" },
  { title: "农产品准入风险分析", value: "5", desc: "新增任务数量", accent: "blue" },
  { title: "农产品出口风险分析", value: "5", desc: "新增任务数量", accent: "yellow" }
];

function getMetricAccent(index: number): MetricAccent {
  return (["cyan", "green", "blue", "yellow"] as const)[index % 4]!;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}
</script>

<template>
  <section v-if="activeTab === '风险评估和准入'" class="section-screen pre-entry-risk-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <!-- <div class="section-heading">
      <i class="section-heading-icon" aria-hidden="true"></i>
      <span>进境前</span>
      <strong>风险评估与准入监管分屏</strong>
    </div> -->

    <article class="section-card pre-entry-risk-chart-card">
      <header class="section-card-title">
        <i class="section-subtitle-icon" aria-hidden="true" />
        <strong>风险分析类型任务数量</strong>
      </header>
      <div class="pre-entry-risk-chart">
        <EChartPanel :chart="effectiveRiskChart" />
      </div>
    </article>

    <article class="section-card pre-entry-risk-detail-card">
      <header class="section-card-title">
        <i class="section-subtitle-icon" aria-hidden="true" />
        <strong>风险分析详情</strong>
      </header>
      <div class="pre-entry-risk-grid">
        <div
          v-for="item in effectiveRiskDetailCards"
          :key="item.title"
          class="section-metric-card pre-entry-risk-metric"
          :class="`accent-${item.accent}`"
        >
          <span>{{ item.title }}</span>
          <strong>{{ item.value }}</strong>
          <em>{{ item.desc }}</em>
        </div>
      </div>
    </article>
  </section>

  <section v-else-if="activeTab === '境外企业'" class="section-screen pre-entry-enterprise-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <!-- <div class="section-heading">
      <i class="section-heading-icon" aria-hidden="true"></i>
      <span>进境前</span>
      <strong>境外企业监管分屏</strong>
    </div> -->

    <div class="pre-entry-enterprise-layout">
      <article class="section-card pre-entry-enterprise-table-card">
        <header class="section-card-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          <strong>境外企业详细数据</strong>
        </header>
        <div v-if="hasEnterpriseTableData" class="pre-entry-table-scroll">
          <table class="pre-entry-enterprise-table">
            <thead>
              <tr>
                <th
                  v-for="column in enterpriseTableColumns"
                  :key="column"
                  :title="column"
                >
                  {{ wrapTableHeaderLabel(column) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in enterpriseRows" :key="row[0]">
                <td v-for="cell in row" :key="`${row[0]}-${cell}`">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="placeholder-screen pre-entry-empty-state">
          <div class="placeholder-card">
            <strong>暂无数据</strong>
            <span>接口返回为空</span>
          </div>
        </div>
      </article>

      <article class="section-card pre-entry-enterprise-chart-card">
        <div class="pre-entry-trend-toolbar">
          <header class="section-card-title pre-entry-trend-title">
            <i class="section-subtitle-icon" aria-hidden="true" />
            <strong>境外企业数量趋势分析</strong>
          </header>
          <div class="pre-entry-enterprise-switch">
            <span class="pre-entry-enterprise-label">数据维度</span>
            <div
              v-if="enterpriseCountryDimensions.length > 0"
              class="pre-entry-enterprise-dimension-group"
            >
              <span class="pre-entry-enterprise-group-label">国家</span>
              <button
                v-for="item in enterpriseCountryDimensions"
                :key="`country-${item.name}`"
                type="button"
                class="section-tab"
                :class="{ active: activeEnterpriseDimension === item.name }"
                :title="item.name"
                @click="setEnterpriseDimension(item.name)"
              >
                {{ item.name }}
              </button>
            </div>
            <div
              v-if="enterpriseProductDimensions.length > 0"
              class="pre-entry-enterprise-dimension-group"
            >
              <span class="pre-entry-enterprise-group-label">产品种类</span>
              <button
                v-for="item in enterpriseProductDimensions"
                :key="`product-${item.name}`"
                type="button"
                class="section-tab"
                :class="{ active: activeEnterpriseDimension === item.name }"
                :title="item.name"
                @click="setEnterpriseDimension(item.name)"
              >
                {{ item.name }}
              </button>
            </div>
          </div>
        </div>
        <div class="pre-entry-trend-chart">
          <EChartPanel :chart="enterpriseChart" />
        </div>
      </article>
    </div>
  </section>

  <section v-else-if="activeTab === '境外预检'" class="section-screen pre-entry-compact-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <!-- <div class="section-heading">
      <i class="section-heading-icon" aria-hidden="true"></i>
      <span>进境前</span>
      <strong>境外预检分屏</strong>
    </div> -->

    <article class="section-card pre-entry-single-chart-card">
      <header class="section-card-title">
        <i class="section-subtitle-icon" aria-hidden="true" />
        <strong>境外预检：567</strong>
      </header>
      <div class="pre-entry-single-chart-body">
        <EChartPanel :chart="effectivePreInspectionChart" />
      </div>
    </article>
  </section>

  <section v-else class="section-screen pre-entry-compact-screen">
    <div class="section-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="section-tab"
        :class="{ active: tab === activeTab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <!-- <div class="section-heading">
      <i class="section-heading-icon" aria-hidden="true"></i>
      <span>进境前</span>
      <strong>检疫审批分屏</strong>
    </div> -->

    <div class="pre-entry-quarantine-grid">
      <article class="section-card pre-entry-pie-card">
        <header class="section-card-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          <strong>{{ effectiveQuarantineApprovalLeftChart.title }}</strong>
        </header>
        <div class="pre-entry-pie-body">
          <EChartPanel :chart="effectiveQuarantineApprovalLeftChart" />
        </div>
      </article>

      <article class="section-card pre-entry-pie-card">
        <header class="section-card-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          <strong>{{ effectiveQuarantineApprovalRightChart.title }}</strong>
        </header>
        <div class="pre-entry-pie-body">
          <EChartPanel :chart="effectiveQuarantineApprovalRightChart" />
        </div>
      </article>
    </div>
  </section>
</template>
