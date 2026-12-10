<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import EChartPanel from "../components/EChartPanel.vue";
import {
  fetchHomeChartResponse,
  toNumericAxis,
  type HomeChartResponse
} from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type YikuTab = "参数库" | "知识库";
type ParameterAccent = "cyan" | "green" | "blue" | "yellow";
type ParameterMetricKey =
  | "codeFormCount"
  | "codeCount"
  | "ruleFormCount"
  | "ruleCount"
  | "serviceConnectCount"
  | "queryCount";
type KnowledgeAccent = "cyan" | "green";

interface KnowledgePanel {
  readonly label: string;
  readonly value: string;
  readonly unit: string;
  readonly accent: KnowledgeAccent;
}

const tabs = ["参数库", "知识库"] as const;
const activeTab = ref<YikuTab>("参数库");
const parameterResponse = ref<HomeChartResponse | null>(null);
const parameterDetailResponse = ref<HomeChartResponse | null>(null);
const parameterUsageResponse = ref<HomeChartResponse | null>(null);
const parameterTableResponse = ref<HomeChartResponse | null>(null);
const knowledgeResponse = ref<HomeChartResponse | null>(null);
const parameterResponseHasError = ref(false);
const parameterDetailResponseHasError = ref(false);
const parameterUsageResponseHasError = ref(false);
const parameterTableResponseHasError = ref(false);
const knowledgeResponseHasError = ref(false);

const fallbackParameterItems = [
  { label: "订阅参数表单", value: 85 },
  { label: "同步参数表单", value: 32 },
  { label: "管理参数表单", value: 22 }
] as const;

const parameterItems = computed(() => {
  if (parameterResponseHasError.value) {
    return fallbackParameterItems.map((item) => ({
      label: item.label,
      value: item.value,
      formattedValue: formatNumber(item.value)
    }));
  }

  const data = parameterResponse.value?.data;

  if (!data || data.xAxis.length === 0) {
    return fallbackParameterItems.map((item) => ({
      label: item.label,
      value: item.value,
      formattedValue: formatNumber(item.value)
    }));
  }

  return data.xAxis.map((label, index) => {
    const value = toNumericAxis(data.yAxis)[index] ?? 0;

    return {
      label,
      value,
      formattedValue: formatNumber(value)
    };
  });
});

const parameterTotal = computed(() =>
  parameterItems.value.reduce((total, item) => total + item.value, 0)
);

const parameterLegendItems = computed(() =>
  parameterItems.value.map((item, index) => ({
    ...item,
    percent:
      parameterTotal.value > 0
        ? `${((item.value / parameterTotal.value) * 100).toFixed(2)}%`
        : "0.00%",
    accent: getParameterAccent(index)
  }))
);

const parameterMetricValues = computed<Record<ParameterMetricKey, string>>(() => ({
  codeFormCount: getParameterTableValue(["代码参数表单数量"]),
  codeCount: getParameterDetailValue(["代码参数量", "代码参数数量"]),
  ruleFormCount: getParameterTableValue(["规则参数表单数量"]),
  ruleCount: getParameterDetailValue(["规则参数量", "规则参数数量"]),
  serviceConnectCount: getParameterUsageValue(["参数服务对接总次数", "服务对接总次数"]),
  queryCount: getParameterUsageValue(["参数查询总次数", "查询总次数"])
}));

const parameterChart = computed<ModuleVisualizationChart>(() => {
  const total = Math.max(parameterTotal.value, 1);

  return {
    title: "参数表单数量分布",
    mode: "pie",
    pieStyle: "donut",
    showLegend: false,
    showLabel: false,
    colors: ["#38bdf8", "#10b981", "#f59e0b"],
    xLabel: "参数类型",
    yLabel: "参数数量",
    total: formatNumber(parameterTotal.value),
    items: parameterItems.value.map((item) => ({
      name: item.label,
      value: item.formattedValue,
      percent: Math.round((item.value / total) * 100)
    }))
  };
});

const knowledgePanels = [
  { label: "知识总量", value: "800,000+", unit: "", accent: "cyan" },
  { label: "新增数量", value: "12,500", unit: "", accent: "green" }
] as const satisfies readonly KnowledgePanel[];

const knowledgeItems = computed(() => {
  if (knowledgeResponseHasError.value) {
    return knowledgePanels;
  }

  const data = knowledgeResponse.value?.data;
  if (!data || data.xAxis.length === 0) {
    return knowledgePanels;
  }

  const values = toNumericAxis(data.yAxis);

  return data.xAxis.slice(0, 2).map((label, index) => ({
    label,
    value: formatKnowledgeValue(label, values[index] ?? 0),
    unit: "",
    accent: (index === 0 ? "cyan" : "green") as KnowledgeAccent
  }));
});

function formatKnowledgeValue(label: string, value: number): string {
  if (label.includes("知识总量")) {
    return `${formatNumber(value)}+`;
  }

  return formatNumber(value);
}

function setActiveTab(tab: YikuTab): void {
  activeTab.value = tab;
}

onMounted(() => {
  void loadParameterData();
});

async function loadParameterData(): Promise<void> {
  const [parameterResult, detailResult, usageResult, tableResult, knowledgeResult] =
    await Promise.allSettled([
      fetchHomeChartResponse({
        chartType: "one_database_parameter",
        chartOrder: 2
      }),
      fetchHomeChartResponse({
        chartType: "one_database_parameter",
        chartOrder: 3
      }),
      fetchHomeChartResponse({
        chartType: "one_database_parameter",
        chartOrder: 4
      }),
      fetchHomeChartResponse({
        chartType: "one_database_parameter",
        chartOrder: 5
      }),
      fetchHomeChartResponse({
        chartType: "one_database_knowledge_base",
        chartOrder: 1
      })
    ]);

  if (parameterResult.status === "fulfilled") {
    parameterResponse.value = parameterResult.value;
  } else {
    parameterResponseHasError.value = true;
    console.log("参数库第一行数据请求失败", parameterResult.reason);
  }

  if (detailResult.status === "fulfilled") {
    parameterDetailResponse.value = detailResult.value;
  } else {
    parameterDetailResponseHasError.value = true;
    console.log("参数库参数量数据请求失败", detailResult.reason);
  }

  if (usageResult.status === "fulfilled") {
    parameterUsageResponse.value = usageResult.value;
  } else {
    parameterUsageResponseHasError.value = true;
    console.log("参数库第三行数据请求失败", usageResult.reason);
  }

  if (tableResult.status === "fulfilled") {
    parameterTableResponse.value = tableResult.value;
  } else {
    parameterTableResponseHasError.value = true;
    console.log("参数库表单数量数据请求失败", tableResult.reason);
  }

  if (knowledgeResult.status === "fulfilled") {
    knowledgeResponse.value = knowledgeResult.value;
  } else {
    knowledgeResponseHasError.value = true;
    console.log("知识库数据请求失败", knowledgeResult.reason);
  }
}

function getParameterAccent(index: number): ParameterAccent {
  return (["cyan", "green", "yellow", "blue"] as const)[index % 4]!;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

function getParameterDetailValue(
  labels: readonly string[],
  showPositiveSign = false
): string {
  if (parameterDetailResponseHasError.value) {
    return getFallbackParameterDetailValue(labels, showPositiveSign);
  }

  const value = getResponseValue(parameterDetailResponse.value, labels);
  const formattedValue = formatNumber(value);

  return showPositiveSign && value > 0 ? `+${formattedValue}` : formattedValue;
}

function getParameterUsageValue(labels: readonly string[]): string {
  if (parameterUsageResponseHasError.value) {
    return getFallbackParameterUsageValue(labels);
  }

  return formatNumber(getResponseValue(parameterUsageResponse.value, labels));
}

function getParameterTableValue(labels: readonly string[]): string {
  if (parameterTableResponseHasError.value) {
    return getFallbackParameterTableValue(labels);
  }

  return formatNumber(getResponseValue(parameterTableResponse.value, labels));
}

function getResponseValue(
  response: HomeChartResponse | null,
  labels: readonly string[]
): number {
  const data = response?.data;
  const index = data?.xAxis.findIndex((candidate) =>
    labels.some((label) => candidate.includes(label) || label.includes(candidate))
  );

  return index !== undefined && index >= 0 ? toNumericAxis(data?.yAxis ?? [])[index] ?? 0 : 0;
}

function getFallbackParameterDetailValue(
  labels: readonly string[],
  showPositiveSign = false
): string {
  const fallbackMap: readonly [readonly string[], number][] = [
    [["代码参数量", "代码参数数量"], 32_580],
    [["规则参数量", "规则参数数量"], 28_740]
  ];

  const fallbackValue =
    fallbackMap.find(([candidateLabels]) =>
      candidateLabels.some((candidate) =>
        labels.some((label) => candidate.includes(label) || label.includes(candidate))
      )
    )?.[1] ?? 0;

  const formattedValue = formatNumber(fallbackValue);
  return showPositiveSign && fallbackValue > 0 ? `+${formattedValue}` : formattedValue;
}

function getFallbackParameterUsageValue(labels: readonly string[]): string {
  const fallbackMap: readonly [readonly string[], number][] = [
    [["参数服务对接总次数", "服务对接总次数"], 1_258_340],
    [["参数查询总次数", "查询总次数"], 3_845_210]
  ];

  const fallbackValue =
    fallbackMap.find(([candidateLabels]) =>
      candidateLabels.some((candidate) =>
        labels.some((label) => candidate.includes(label) || label.includes(candidate))
      )
    )?.[1] ?? 0;

  return formatNumber(fallbackValue);
}

function getFallbackParameterTableValue(labels: readonly string[]): string {
  const fallbackMap: readonly [readonly string[], number][] = [
    [["代码参数表单数量"], 45],
    [["规则参数表单数量"], 38]
  ];

  const fallbackValue =
    fallbackMap.find(([candidateLabels]) =>
      candidateLabels.some((candidate) =>
        labels.some((label) => candidate.includes(label) || label.includes(candidate))
      )
    )?.[1] ?? 0;

  return formatNumber(fallbackValue);
}

</script>

<template>
  <section class="yiku-screen" :class="{ 'yiku-screen-knowledge': activeTab === '知识库' }">
    <div class="yiku-topbar">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="yiku-tab"
        :class="{ active: activeTab === tab }"
        @click="setActiveTab(tab)"
      >
        {{ tab }}
      </button>
    </div>

    <template v-if="activeTab === '参数库'">
      <!-- <div class="yiku-heading">
      <i class="yiku-heading-icon" aria-hidden="true"></i>
      <strong>参数总体情况</strong>
      </div> -->

      <section class="yiku-card yiku-summary">
        <h2 class="yiku-card-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          参数表单数量分布
        </h2>
        <div class="yiku-summary-content">
          <div class="yiku-donut-wrap">
            <EChartPanel :chart="parameterChart" />
          </div>
          <div class="yiku-legend">
            <div
              v-for="item in parameterLegendItems"
              :key="item.label"
              class="yiku-legend-row"
            >
              <span class="dot" :class="`dot-${item.accent}`" />
              <span class="yiku-legend-label">{{ item.label }}</span>
              <div class="yiku-legend-metrics">
                <strong>{{ item.formattedValue }}</strong>
                <em>{{ item.percent }}</em>
              </div>
            </div>
            <div class="yiku-total-row">
              <span>总计</span>
              <strong>{{ formatNumber(parameterTotal) }}</strong>
            </div>
          </div>
        </div>
      </section>

      <section class="yiku-grid-2 yiku-parameter-detail-grid">
        <article class="yiku-card yiku-parameter-detail-card">
          <h3 class="yiku-card-title">
            <i class="section-subtitle-icon" aria-hidden="true" />
            代码参数
          </h3>
          <div class="yiku-metric-list">
            <div>
              <span>代码参数表单数量</span>
              <strong>{{ parameterMetricValues.codeFormCount }}</strong>
            </div>
            <div>
              <span>代码参数量</span>
              <strong>{{ parameterMetricValues.codeCount }}</strong>
            </div>
          </div>
        </article>
        <article class="yiku-card yiku-parameter-detail-card">
          <h3 class="yiku-card-title">
            <i class="section-subtitle-icon" aria-hidden="true" />
            规则参数
          </h3>
          <div class="yiku-metric-list">
            <div>
              <span>规则参数表单数量</span>
              <strong>{{ parameterMetricValues.ruleFormCount }}</strong>
            </div>
            <div>
              <span>规则参数量</span>
              <strong>{{ parameterMetricValues.ruleCount }}</strong>
            </div>
          </div>
        </article>
      </section>

      <section class="yiku-grid-2">
        <article class="yiku-card yiku-stat-card">
          <div class="yiku-stat-icon yiku-stat-icon-cyan">⇄</div>
          <span>参数服务对接总次数</span>
          <strong>{{ parameterMetricValues.serviceConnectCount }}</strong>
        </article>
        <article class="yiku-card yiku-stat-card">
          <div class="yiku-stat-icon yiku-stat-icon-blue">⌕</div>
          <span>参数查询总次数</span>
          <strong>{{ parameterMetricValues.queryCount }}</strong>
        </article>
      </section>
    </template>

    <template v-else>
      <section class="one-brain-panel one-brain-model-panel yiku-knowledge-panel-wrap">
        <header class="one-brain-title">
          <i class="section-subtitle-icon" aria-hidden="true" />
          <strong>知识库</strong>
        </header>

        <div v-if="knowledgeItems.length > 0" class="one-brain-model-grid">
          <article
            v-for="item in knowledgeItems"
            :key="item.label"
            class="one-brain-model-card"
            :class="`accent-${item.accent}`"
          >
            <span class="one-brain-model-label">{{ item.label }}</span>
            <div class="one-brain-model-value-row">
              <strong>{{ item.value }}</strong>
              <em v-if="item.unit">{{ item.unit }}</em>
            </div>
          </article>
        </div>
        <div v-else class="one-brain-empty">暂无数据</div>
      </section>
    </template>
  </section>
</template>
