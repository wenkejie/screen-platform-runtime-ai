<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { SHOW_COMPANION_ANIMAL } from "../config/screenFeatures";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { fetchHomeChartResponse, toNumericAxis, type HomeChartResponse } from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type TabKey = "农产品" | "木质包装" | "伴侣动物" | "不合格";

const tabs = (
  SHOW_COMPANION_ANIMAL
    ? ["农产品", "木质包装", "伴侣动物", "不合格"]
    : ["农产品", "木质包装", "不合格"]
) as readonly TabKey[];
const activeTab = ref<TabKey>("农产品");
const loadedTabs = new Set<TabKey>();

const exportProductResponse = ref<HomeChartResponse | null>(null);
const woodPackagingResponse = ref<HomeChartResponse | null>(null);
const woodPackagingSecondResponse = ref<HomeChartResponse | null>(null);
const companionAnimalResponse = ref<HomeChartResponse | null>(null);
const unqualifiedFirstResponse = ref<HomeChartResponse | null>(null);
const unqualifiedSecondResponse = ref<HomeChartResponse | null>(null);
const unqualifiedThirdResponse = ref<HomeChartResponse | null>(null);

const exportProductHasError = ref(false);
const woodPackagingHasError = ref(false);
const woodPackagingSecondHasError = ref(false);
const companionAnimalHasError = ref(false);
const unqualifiedFirstHasError = ref(false);
const unqualifiedSecondHasError = ref(false);
const unqualifiedThirdHasError = ref(false);

const exportProductFallbackChart: ModuleVisualizationChart = {
  title: "出口农产品企业数量各直属海关分布",
  subtitle: "按直属海关统计出口农产品企业数量",
  mode: "pie",
  xLabel: "直属海关",
  yLabel: "企业数量",
  pieStyle: "solid",
  legendPosition: "left",
  items: [
    { name: "上海海关", value: "350", percent: 100 },
    { name: "深圳海关", value: "280", percent: 80 },
    { name: "广州海关", value: "250", percent: 71 },
    { name: "青岛海关", value: "220", percent: 63 },
    { name: "宁波海关", value: "200", percent: 57 },
    { name: "其他海关", value: "150", percent: 43 }
  ]
};

const woodPackagingFallbackChart: ModuleVisualizationChart = {
  title: "各直属海关木质包装企业数量",
  subtitle: "按直属海关统计木质包装企业数量",
  mode: "bar",
  xLabel: "直属海关",
  yLabel: "企业数量",
  items: [
    { name: "上海海关", value: "350", percent: 100 },
    { name: "深圳海关", value: "280", percent: 80 },
    { name: "广州海关", value: "250", percent: 71 },
    { name: "青岛海关", value: "220", percent: 63 },
    { name: "宁波海关", value: "200", percent: 57 },
    { name: "天津海关", value: "180", percent: 51 },
    { name: "大连海关", value: "160", percent: 46 },
    { name: "厦门海关", value: "150", percent: 43 },
    { name: "拱北海关", value: "140", percent: 40 },
    { name: "黄埔海关", value: "130", percent: 37 }
  ]
};

const woodPackagingSecondFallbackChart: ModuleVisualizationChart = {
  title: "各直属海关已审核合格的木质包装件数",
  subtitle: "按直属海关统计已审核合格木质包装件数",
  mode: "bar",
  xLabel: "直属海关",
  yLabel: "已审核合格木质包装件数",
  items: [
    { name: "上海海关", value: "2800", percent: 100 },
    { name: "深圳海关", value: "2200", percent: 79 },
    { name: "广州海关", value: "1900", percent: 68 },
    { name: "青岛海关", value: "1600", percent: 57 },
    { name: "宁波海关", value: "1400", percent: 50 },
    { name: "天津海关", value: "1300", percent: 46 },
    { name: "大连海关", value: "1200", percent: 43 },
    { name: "厦门海关", value: "1100", percent: 39 },
    { name: "拱北海关", value: "1000", percent: 36 },
    { name: "黄埔海关", value: "900", percent: 32 }
  ]
};

const companionAnimalFallbackChart: ModuleVisualizationChart = {
  title: "伴侣动物",
  subtitle: "待下任务书",
  mode: "pie",
  xLabel: "类别",
  yLabel: "数量",
  pieStyle: "donut",
  legendPosition: "left",
  items: [
    { name: "合格", value: "192", percent: 60 },
    { name: "处理", value: "128", percent: 40 }
  ]
};

const unqualifiedFirstFallbackChart: ModuleVisualizationChart = {
  title: "植物及植物产品通报来源国家（地区）批次数量",
  subtitle: "按来源国家（地区）统计批次数量",
  mode: "bar",
  xLabel: "来源国家（地区）",
  yLabel: "批次数量",
  items: [
    { name: "美国", value: "15", percent: 100 },
    { name: "欧盟", value: "12", percent: 80 },
    { name: "日本", value: "10", percent: 67 },
    { name: "韩国", value: "8", percent: 53 },
    { name: "澳大利亚", value: "6", percent: 40 },
    { name: "加拿大", value: "5", percent: 33 },
    { name: "新西兰", value: "4", percent: 27 },
    { name: "俄罗斯", value: "3", percent: 20 }
  ]
};

const unqualifiedSecondFallbackChart: ModuleVisualizationChart = {
  title: "动物及动物产品通报来源国家（地区）批次数量",
  subtitle: "按来源国家（地区）统计批次数量",
  mode: "bar",
  xLabel: "来源国家（地区）",
  yLabel: "批次数量",
  items: [
    { name: "美国", value: "10", percent: 100 },
    { name: "欧盟", value: "8", percent: 80 },
    { name: "日本", value: "6", percent: 60 },
    { name: "韩国", value: "5", percent: 50 },
    { name: "澳大利亚", value: "4", percent: 40 },
    { name: "加拿大", value: "3", percent: 30 },
    { name: "新西兰", value: "2", percent: 20 },
    { name: "俄罗斯", value: "1", percent: 10 }
  ]
};

const unqualifiedThirdFallbackChart: ModuleVisualizationChart = {
  title: "退运货物的来源国家（地区）批次数量",
  subtitle: "按来源国家（地区）统计退运货物批次数量",
  mode: "bar",
  xLabel: "来源国家（地区）",
  yLabel: "批次数量",
  items: [
    { name: "美国", value: "8", percent: 100 },
    { name: "欧盟", value: "6", percent: 75 },
    { name: "日本", value: "4", percent: 50 },
    { name: "韩国", value: "3", percent: 38 },
    { name: "澳大利亚", value: "2", percent: 25 },
    { name: "加拿大", value: "2", percent: 25 },
    { name: "新西兰", value: "1", percent: 13 },
    { name: "俄罗斯", value: "1", percent: 13 }
  ]
};

const effectiveExportProductChart = computed(() => {
  if (!exportProductHasError.value && exportProductResponse.value) {
    return responseToChart(exportProductFallbackChart, exportProductResponse.value, {
      title: "出口农产品企业数量各直属海关分布",
      subtitle: exportProductResponse.value.data.chartRemark ?? "按直属海关统计出口农产品企业数量",
      mode: "pie"
    });
  }

  return exportProductHasError.value
    ? exportProductFallbackChart
    : createEmptyChart(exportProductFallbackChart);
});

const effectiveWoodPackagingChart = computed(() => {
  if (!woodPackagingHasError.value && woodPackagingResponse.value) {
    return responseToChart(woodPackagingFallbackChart, woodPackagingResponse.value, {
      title: "各直属海关木质包装企业数量",
      subtitle: woodPackagingResponse.value.data.chartRemark ?? "按直属海关统计木质包装企业数量",
      mode: "bar"
    });
  }

  return woodPackagingHasError.value
    ? woodPackagingFallbackChart
    : createEmptyChart(woodPackagingFallbackChart);
});

const effectiveWoodPackagingSecondChart = computed(() => {
  if (!woodPackagingSecondHasError.value && woodPackagingSecondResponse.value) {
    return responseToChart(woodPackagingSecondFallbackChart, woodPackagingSecondResponse.value, {
      title: "各直属海关已审核合格的木质包装件数",
      subtitle: "按直属海关统计已审核合格木质包装件数",
      mode: "bar",
      yLabel: "已审核合格木质包装件数"
    });
  }

  return woodPackagingSecondHasError.value
    ? woodPackagingSecondFallbackChart
    : createEmptyChart(woodPackagingSecondFallbackChart);
});

const effectiveCompanionAnimalChart = computed(() => {
  if (!companionAnimalHasError.value && companionAnimalResponse.value) {
    return responseToChart(companionAnimalFallbackChart, companionAnimalResponse.value, {
      title: "伴侣动物",
      subtitle: companionAnimalResponse.value.data.chartRemark ?? "待下任务书",
      mode: "pie"
    });
  }

  return companionAnimalHasError.value
    ? companionAnimalFallbackChart
    : createEmptyChart(companionAnimalFallbackChart);
});

const effectiveUnqualifiedFirstChart = computed(() => {
  if (!unqualifiedFirstHasError.value && unqualifiedFirstResponse.value) {
    return responseToChart(unqualifiedFirstFallbackChart, unqualifiedFirstResponse.value, {
      title: "植物及植物产品通报来源国家（地区）批次数量",
      subtitle: unqualifiedFirstResponse.value.data.chartRemark ?? "按来源国家（地区）统计批次数量",
      mode: "bar"
    });
  }

  return unqualifiedFirstHasError.value
    ? unqualifiedFirstFallbackChart
    : createEmptyChart(unqualifiedFirstFallbackChart);
});

const effectiveUnqualifiedSecondChart = computed(() => {
  if (!unqualifiedSecondHasError.value && unqualifiedSecondResponse.value) {
    return responseToChart(unqualifiedSecondFallbackChart, unqualifiedSecondResponse.value, {
      title: "动物及动物产品通报来源国家（地区）批次数量",
      subtitle: unqualifiedSecondResponse.value.data.chartRemark ?? "按来源国家（地区）统计批次数量",
      mode: "bar"
    });
  }

  return unqualifiedSecondHasError.value
    ? unqualifiedSecondFallbackChart
    : createEmptyChart(unqualifiedSecondFallbackChart);
});

const effectiveUnqualifiedThirdChart = computed(() => {
  if (!unqualifiedThirdHasError.value && unqualifiedThirdResponse.value) {
    return responseToChart(unqualifiedThirdFallbackChart, unqualifiedThirdResponse.value, {
      title: "退运货物的来源国家（地区）批次数量",
      subtitle: unqualifiedThirdResponse.value.data.chartRemark ?? "按来源国家（地区）统计退运货物批次数量",
      mode: "bar"
    });
  }

  return unqualifiedThirdHasError.value
    ? unqualifiedThirdFallbackChart
    : createEmptyChart(unqualifiedThirdFallbackChart);
});

const blocks = computed<readonly SectionBlock[]>(() => {
  if (activeTab.value === "农产品") {
    return [
      {
        title: "出口农产品企业数量各直属海关分布",
        icon: "◌",
        chart: effectiveExportProductChart.value,
        span: 2
      }
    ];
  }

  if (activeTab.value === "木质包装") {
    return [
      {
        title: "各直属海关木质包装企业数量",
        icon: "□",
        chart: effectiveWoodPackagingChart.value,
        span: 2
      },
      {
        title: "各直属海关已审核合格的木质包装件数",
        icon: "□",
        chart: effectiveWoodPackagingSecondChart.value,
        span: 2
      }
    ];
  }

  if (SHOW_COMPANION_ANIMAL && activeTab.value === "伴侣动物") {
    return [
      {
        title: "伴侣动物",
        icon: "◇",
        chart: effectiveCompanionAnimalChart.value,
        span: 2
      }
    ];
  }

  return [
    {
      title: "植物及植物产品通报来源国家（地区）批次数量",
      icon: "!",
      chart: effectiveUnqualifiedFirstChart.value,
      span: 2
    },
    {
      title: "动物及动物产品通报来源国家（地区）批次数量",
      icon: "!",
      chart: effectiveUnqualifiedSecondChart.value,
      span: 2
    },
    {
      title: "退运货物的来源国家（地区）批次数量",
      icon: "!",
      chart: effectiveUnqualifiedThirdChart.value,
      span: 2
    }
  ];
});

onMounted(() => {
  void loadTabData(activeTab.value);
});

function setActiveTab(tab: string) {
  if (!tabs.includes(tab as TabKey)) {
    return;
  }

  activeTab.value = tab as TabKey;
  void loadTabData(activeTab.value);
}

async function loadTabData(tab: TabKey): Promise<void> {
  if (loadedTabs.has(tab)) {
    return;
  }

  loadedTabs.add(tab);

  if (tab === "农产品") {
    const result = await fetchChart({
      chartType: "exit_export_agricultural_products",
      chartOrder: 2
    });

    if (result.status === "fulfilled") {
      exportProductResponse.value = result.value;
    } else {
      exportProductHasError.value = true;
      console.log("出境农产品数据请求失败", result.reason);
    }

    return;
  }

  if (tab === "木质包装") {
    const [firstResult, secondResult] = await Promise.allSettled([
      fetchHomeChartResponse({
        chartType: "exit_wood_packaging",
        chartOrder: 2
      }),
      fetchHomeChartResponse({
        chartType: "exit_wood_packaging",
        chartOrder: 3
      })
    ]);

    if (firstResult.status === "fulfilled") {
      woodPackagingResponse.value = firstResult.value;
    } else {
      woodPackagingHasError.value = true;
      console.log("出境木质包装企业数量数据请求失败", firstResult.reason);
    }

    if (secondResult.status === "fulfilled") {
      woodPackagingSecondResponse.value = secondResult.value;
    } else {
      woodPackagingSecondHasError.value = true;
      console.log("出境已审核合格木质包装件数数据请求失败", secondResult.reason);
    }

    return;
  }

  if (SHOW_COMPANION_ANIMAL && tab === "伴侣动物") {
    const result = await fetchChart({
      chartType: "exit_companion_animal"
    });

    if (result.status === "fulfilled") {
      companionAnimalResponse.value = result.value;
    } else {
      companionAnimalHasError.value = true;
      console.log("出境伴侣动物数据请求失败", result.reason);
    }

    return;
  }

  const [firstResult, secondResult, thirdResult] = await Promise.allSettled([
    fetchHomeChartResponse({
      chartType: "exit_unqualified_notification",
      chartOrder: 2
    }),
    fetchHomeChartResponse({
      chartType: "exit_unqualified_notification",
      chartOrder: 3
    }),
    fetchHomeChartResponse({
      chartType: "exit_unqualified_notification",
      chartOrder: 4
    })
  ]);

  if (firstResult.status === "fulfilled") {
    unqualifiedFirstResponse.value = firstResult.value;
  } else {
    unqualifiedFirstHasError.value = true;
    console.log("出境不合格通报图表1数据请求失败", firstResult.reason);
  }

  if (secondResult.status === "fulfilled") {
    unqualifiedSecondResponse.value = secondResult.value;
  } else {
    unqualifiedSecondHasError.value = true;
    console.log("出境不合格通报图表2数据请求失败", secondResult.reason);
  }

  if (thirdResult.status === "fulfilled") {
    unqualifiedThirdResponse.value = thirdResult.value;
  } else {
    unqualifiedThirdHasError.value = true;
    console.log("出境不合格通报图表3数据请求失败", thirdResult.reason);
  }
}

function fetchChart(request: {
  readonly chartType: string;
  readonly chartOrder?: number;
}): Promise<PromiseSettledResult<HomeChartResponse>> {
  return fetchHomeChartResponse(request).then(
    (value) => ({ status: "fulfilled" as const, value }),
    (reason) => ({ status: "rejected" as const, reason })
  );
}

function responseToChart(
  fallbackChart: ModuleVisualizationChart,
  response: HomeChartResponse,
  overrides: Partial<Pick<ModuleVisualizationChart, "title" | "subtitle" | "mode" | "yLabel">>
): ModuleVisualizationChart {
  const values = toNumericAxis(response.data.yAxis);
  const names = response.data.xAxis;
  const limit = Math.min(names.length, values.length, 10);
  const topNames = names.slice(0, limit);
  const topValues = values.slice(0, limit);
  const max = Math.max(...topValues, 1);

  return {
    ...fallbackChart,
    ...overrides,
    total: formatNumber(topValues.reduce((sum, value) => sum + value, 0)),
    yLabel:
      overrides.yLabel ??
      response.data.metric ??
      response.data.series?.[0]?.name ??
      fallbackChart.yLabel,
    items: topNames.map((name, index) => {
      const value = topValues[index] ?? 0;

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
    eyebrow="出境"
    title="出口检疫与通报分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
