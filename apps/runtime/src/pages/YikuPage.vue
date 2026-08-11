<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import EChartPanel from "../components/EChartPanel.vue";
import {
  fetchHomeChartResponse,
  type HomeChartResponse
} from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type YikuTab = "参数库" | "知识库";
type ParameterAccent = "cyan" | "green" | "blue" | "yellow";
type ParameterMetricKey =
  | "codeFormCount"
  | "codeCount"
  | "codeMonthlyIncrease"
  | "ruleFormCount"
  | "ruleCount"
  | "ruleMonthlyIncrease"
  | "serviceConnectCount"
  | "queryCount";
type KnowledgeAccent = "cyan" | "green" | "blue" | "plain";
type KnowledgePanelSize = "large" | "small";

interface KnowledgePanel {
  readonly label: string;
  readonly value: string;
  readonly icon: string;
  readonly accent: KnowledgeAccent;
  readonly size: KnowledgePanelSize;
}

const tabs = ["参数库", "知识库"] as const;
const activeTab = ref<YikuTab>("参数库");
const parameterResponse = ref<HomeChartResponse | null>(null);
const parameterDetailResponse = ref<HomeChartResponse | null>(null);
const parameterUsageResponse = ref<HomeChartResponse | null>(null);
const knowledgeResponse = ref<HomeChartResponse | null>(null);
const parameterResponseHasError = ref(false);
const parameterDetailResponseHasError = ref(false);
const parameterUsageResponseHasError = ref(false);
const knowledgeResponseHasError = ref(false);

const fallbackParameterItems = [
  { label: "参数表单数量", value: 156 },
  { label: "参数总量", value: 1_200_000 }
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

  if (!data) {
    return [];
  }

  return data.xAxis.map((label, index) => {
    const value = data.yAxis[index] ?? 0;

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
    percent: parameterTotal.value > 0 ? `${((item.value / parameterTotal.value) * 100).toFixed(2)}%` : "0.00%",
    accent: getParameterAccent(index)
  }))
);

const parameterMetricValues = computed<Record<ParameterMetricKey, string>>(() => ({
  codeFormCount: getParameterDetailValue(["代码参数表单数量"]),
  codeCount: getParameterDetailValue(["代码参数量", "代码参数数量"]),
  codeMonthlyIncrease: getParameterDetailValue(["代码参数月增量", "代码参数新增"], true),
  ruleFormCount: getParameterDetailValue(["规则参数表单数量"]),
  ruleCount: getParameterDetailValue(["规则参数量", "规则参数数量"]),
  ruleMonthlyIncrease: getParameterDetailValue(["规则参数月增量", "规则参数新增"], true),
  serviceConnectCount: getParameterUsageValue(["参数服务对接总次数", "服务对接总次数"]),
  queryCount: getParameterUsageValue(["参数查询总次数", "查询总次数"])
}));

const parameterChart = computed<ModuleVisualizationChart>(() => {
  const max = Math.max(...parameterItems.value.map((item) => item.value), 1);

  return {
    title: "参数表单数量分布",
    mode: "pie",
    xLabel: "参数类型",
    yLabel: "参数数量",
    total: formatNumber(parameterTotal.value),
    items: parameterItems.value.map((item) => ({
      name: item.label,
      value: item.formattedValue,
      percent: Math.max(8, Math.round((item.value / max) * 100))
    }))
  };
});

const knowledgePanels = [
  { label: "知识总量", value: "800,000+", icon: "▤", accent: "cyan", size: "large" },
  { label: "新增数量", value: "12,500", icon: "+", accent: "green", size: "large" },
  { label: "法规知识", value: "256,000", icon: "", accent: "plain", size: "small" },
  { label: "标准知识", value: "312,000", icon: "", accent: "plain", size: "small" },
  { label: "案例知识", value: "232,000", icon: "", accent: "plain", size: "small" }
 ] as const satisfies readonly KnowledgePanel[];

const knowledgeItems = computed(() => {
  if (knowledgeResponseHasError.value) {
    return knowledgePanels;
  }

  const data = knowledgeResponse.value?.data;
  if (!data) {
    return [];
  }

  return knowledgePanels.map((panel) => ({
    ...panel,
    value: formatNumber(getResponseValue(knowledgeResponse.value, [panel.label]))
  }));
});

function setActiveTab(tab: YikuTab): void {
  activeTab.value = tab;
}

onMounted(() => {
  void loadParameterData();
});

async function loadParameterData(): Promise<void> {
  const [parameterResult, detailResult, usageResult, knowledgeResult] = await Promise.allSettled([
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
    console.log("参数库第二行数据请求失败", detailResult.reason);
  }

  if (usageResult.status === "fulfilled") {
    parameterUsageResponse.value = usageResult.value;
  } else {
    parameterUsageResponseHasError.value = true;
    console.log("参数库第三行数据请求失败", usageResult.reason);
  }

  if (knowledgeResult.status === "fulfilled") {
    knowledgeResponse.value = knowledgeResult.value;
  } else {
    knowledgeResponseHasError.value = true;
    console.log("知识库数据请求失败", knowledgeResult.reason);
  }
}

function getParameterAccent(index: number): ParameterAccent {
  return (["cyan", "green", "blue", "yellow"] as const)[index % 4]!;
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

function getResponseValue(
  response: HomeChartResponse | null,
  labels: readonly string[]
): number {
  const data = response?.data;
  const index = data?.xAxis.findIndex((candidate) =>
    labels.some((label) => candidate.includes(label) || label.includes(candidate))
  );

  return index !== undefined && index >= 0 ? data?.yAxis[index] ?? 0 : 0;
}

function getFallbackParameterDetailValue(
  labels: readonly string[],
  showPositiveSign = false
): string {
  const fallbackMap: readonly [readonly string[], number][] = [
    [["代码参数表单数量"], 45],
    [["代码参数量", "代码参数数量"], 32_580],
    [["代码参数月增量", "代码参数新增"], 1_250],
    [["规则参数表单数量"], 38],
    [["规则参数量", "规则参数数量"], 28_740],
    [["规则参数月增量", "规则参数新增"], 980]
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
      <div class="yiku-heading">
      <span class="yiku-heading-icon">▥</span>
      <strong>参数总体情况</strong>
      </div>

      <section class="yiku-card yiku-summary">
        <h2 class="yiku-card-title">参数表单数量分布</h2>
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
              <span>{{ item.label }}</span>
              <strong>{{ item.formattedValue }}</strong>
              <em>{{ item.percent }}</em>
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
          <h3 class="yiku-card-title">代码参数</h3>
          <div class="yiku-metric-list">
            <div>
              <span>代码参数表单数量</span>
              <strong>{{ parameterMetricValues.codeFormCount }}</strong>
            </div>
            <div>
              <span>代码参数量</span>
              <strong>{{ parameterMetricValues.codeCount }}</strong>
            </div>
            <div>
              <span>代码参数月增量</span>
              <strong class="positive">{{ parameterMetricValues.codeMonthlyIncrease }}</strong>
            </div>
          </div>
        </article>
        <article class="yiku-card yiku-parameter-detail-card">
          <h3 class="yiku-card-title">规则参数</h3>
          <div class="yiku-metric-list">
            <div>
              <span>规则参数表单数量</span>
              <strong>{{ parameterMetricValues.ruleFormCount }}</strong>
            </div>
            <div>
              <span>规则参数量</span>
              <strong>{{ parameterMetricValues.ruleCount }}</strong>
            </div>
            <div>
              <span>规则参数月增量</span>
              <strong class="positive">{{ parameterMetricValues.ruleMonthlyIncrease }}</strong>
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
      <div class="yiku-heading">
        <span class="yiku-heading-icon">▥</span>
        <strong>知识库总体情况</strong>
      </div>

      <section class="yiku-knowledge-grid">
        <article
          v-for="item in knowledgeItems"
          :key="item.label"
          class="yiku-card yiku-knowledge-panel"
          :class="[`accent-${item.accent}`, `knowledge-panel-${item.size}`]"
        >
          <div class="yiku-knowledge-panel-top">
            <div v-if="item.icon" class="yiku-knowledge-panel-icon">{{ item.icon }}</div>
            <div class="yiku-knowledge-panel-meta">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
        </article>
      </section>
    </template>
  </section>
</template>
