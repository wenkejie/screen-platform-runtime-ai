<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import SectionPage from "./SectionPage.vue";
import {
  fetchHomeChartResponse,
  toNumericAxis,
  type HomeChartResponse
} from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type TabKey = "初筛鉴定" | "疫情截获" | "除害处理";

const tabs = ["初筛鉴定", "疫情截获", "除害处理"] as const;
const activeTab = ref<TabKey>("初筛鉴定");
const primaryIdentificationResponse = ref<HomeChartResponse | null>(null);
const epidemicInterceptionResponse = ref<HomeChartResponse | null>(null);
const disinfectionTreatmentResponse = ref<HomeChartResponse | null>(null);
const primaryIdentificationHasError = ref(false);
const epidemicInterceptionHasError = ref(false);
const disinfectionTreatmentHasError = ref(false);
const loadedTabs = new Set<TabKey>();

const primaryIdentificationChart = {
  title: "全国直属关初筛鉴定室数量排名",
  subtitle: "横坐标：直属关（前五）",
  mode: "line" as const,
  xLabel: "直属关（前五）",
  yLabel: "鉴定室数量",
  items: [
    { name: "上海海关", value: "15", percent: 100 },
    { name: "深圳海关", value: "12", percent: 80 },
    { name: "广州海关", value: "10", percent: 67 },
    { name: "北京海关", value: "9", percent: 60 },
    { name: "青岛海关", value: "8", percent: 53 }
  ]
};

const epidemicInterceptionChart = {
  title: "疫情截获：1,245批次",
  subtitle: "待下任务书",
  mode: "line" as const,
  xLabel: "月份",
  yLabel: "待下任务书",
  items: [
    { name: "1月", value: "150", percent: 48 },
    { name: "2月", value: "180", percent: 58 },
    { name: "3月", value: "220", percent: 71 },
    { name: "4月", value: "250", percent: 81 },
    { name: "5月", value: "280", percent: 90 },
    { name: "6月", value: "320", percent: 100 }
  ]
};

const disinfectionTreatmentChart = {
  title: "除害处理：2,890",
  subtitle: "待下任务书",
  mode: "line" as const,
  xLabel: "月份",
  yLabel: "待下任务书",
  items: [
    { name: "1月", value: "200", percent: 50 },
    { name: "2月", value: "240", percent: 60 },
    { name: "3月", value: "280", percent: 70 },
    { name: "4月", value: "310", percent: 78 },
    { name: "5月", value: "360", percent: 90 },
    { name: "6月", value: "400", percent: 100 }
  ]
};

const effectivePrimaryIdentificationChart = computed(() => {
  if (!primaryIdentificationHasError.value && primaryIdentificationResponse.value) {
    return responseToChart(primaryIdentificationChart, primaryIdentificationResponse.value, {
      title: "全国直属关初筛鉴定室数量排名",
      subtitle:
        primaryIdentificationResponse.value.data.chartRemark ??
        "横坐标：直属关（前五）；纵坐标：鉴定室数量",
      mode: "line"
    });
  }

  return primaryIdentificationHasError.value
    ? primaryIdentificationChart
    : createEmptyChart(primaryIdentificationChart);
});

const effectiveEpidemicInterceptionChart = computed(() => {
  if (!epidemicInterceptionHasError.value && epidemicInterceptionResponse.value) {
    return responseToChart(epidemicInterceptionChart, epidemicInterceptionResponse.value, {
      title: "疫情截获：1,245批次",
      subtitle: "待下任务书",
      mode: "line"
    });
  }

  return epidemicInterceptionHasError.value
    ? epidemicInterceptionChart
    : createEmptyChart(epidemicInterceptionChart);
});

const effectiveDisinfectionTreatmentChart = computed(() => {
  if (!disinfectionTreatmentHasError.value && disinfectionTreatmentResponse.value) {
    return responseToChart(disinfectionTreatmentChart, disinfectionTreatmentResponse.value, {
      title: "除害处理：2,890",
      subtitle: "待下任务书",
      mode: "line"
    });
  }

  return disinfectionTreatmentHasError.value
    ? disinfectionTreatmentChart
    : createEmptyChart(disinfectionTreatmentChart);
});

onMounted(() => {
  void loadTabData(activeTab.value);
});

function isTabKey(tab: string): tab is TabKey {
  return tabs.includes(tab as TabKey);
}

function setActiveTab(tab: string) {
  if (!isTabKey(tab)) {
    return;
  }

  activeTab.value = tab;
  void loadTabData(tab);
}

async function loadTabData(tab: TabKey): Promise<void> {
  if (loadedTabs.has(tab)) {
    return;
  }

  loadedTabs.add(tab);

  if (tab === "初筛鉴定") {
    await loadPrimaryIdentification();
    return;
  }

  if (tab === "疫情截获") {
    await loadEpidemicInterception();
    return;
  }

  await loadDisinfectionTreatment();
}

async function loadPrimaryIdentification(): Promise<void> {
  const result = await fetchHomeChartResponse({
    chartType: "entry_primary_identification"
  }).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason })
  );

  if (result.status === "fulfilled") {
    primaryIdentificationResponse.value = result.value;
  } else {
    primaryIdentificationHasError.value = true;
    console.log("进境时初筛鉴定数据请求失败", result.reason);
  }
}

async function loadEpidemicInterception(): Promise<void> {
  const result = await fetchHomeChartResponse({
    chartType: "entry_epidemic_interception"
  }).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason })
  );

  if (result.status === "fulfilled") {
    epidemicInterceptionResponse.value = result.value;
  } else {
    epidemicInterceptionHasError.value = true;
    console.log("进境时疫情截获数据请求失败", result.reason);
  }
}

async function loadDisinfectionTreatment(): Promise<void> {
  const result = await fetchHomeChartResponse({
    chartType: "entry_disinfection_treatment"
  }).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason })
  );

  if (result.status === "fulfilled") {
    disinfectionTreatmentResponse.value = result.value;
  } else {
    disinfectionTreatmentHasError.value = true;
    console.log("进境时除害处理数据请求失败", result.reason);
  }
}

function responseToChart(
  fallbackChart: ModuleVisualizationChart,
  response: HomeChartResponse,
  overrides: Partial<Pick<ModuleVisualizationChart, "title" | "subtitle" | "mode">>
): ModuleVisualizationChart {
  const values = toNumericAxis(response.data.yAxis);
  const max = Math.max(...values, 1);

  return {
    ...fallbackChart,
    ...overrides,
    yLabel: response.data.metric ?? response.data.series?.[0]?.name ?? fallbackChart.yLabel,
    items: response.data.xAxis.map((name, index) => {
      const value = values[index] ?? 0;

      return {
        name,
        value: formatNumber(value),
        percent: Math.max(8, Math.round((value / max) * 100))
      };
    })
  };
}

function createEmptyChart(chart: ModuleVisualizationChart): ModuleVisualizationChart {
  return {
    ...chart,
    total: "0",
    items: []
  };
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}
</script>

<template>
  <SectionPage
    eyebrow="进境时"
    title="口岸查验与处置分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="
      activeTab === '初筛鉴定'
        ? [
            {
              title: '初筛鉴定',
              icon: '⌕',
              chart: effectivePrimaryIdentificationChart,
              span: 2
            }
          ]
        : activeTab === '疫情截获'
          ? [
              {
                title: '疫情截获',
                icon: '!',
                chart: effectiveEpidemicInterceptionChart,
                span: 2
              }
            ]
          : [
              {
                title: '除害处理',
                icon: '◇',
                chart: effectiveDisinfectionTreatmentChart,
                span: 2
              }
            ]
    "
    @tab-change="setActiveTab"
  />
</template>
