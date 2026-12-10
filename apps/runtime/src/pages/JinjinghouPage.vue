<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { fetchHomeChartResponse, toNumericAxis, type HomeChartResponse } from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type TabKey = "粮食" | "进口农产品" | "种苗" | "隔离检疫";

const tabs = ["粮食", "进口农产品", "种苗", "隔离检疫"] as const;
const activeTab = ref<TabKey>("粮食");
const loadedTabs = new Set<TabKey>();

const grainKindResponse = ref<HomeChartResponse | null>(null);
const grainCountryResponse = ref<HomeChartResponse | null>(null);
const importedAgriculturalProductsResponse = ref<HomeChartResponse | null>(null);
const seedlingProductResponse = ref<HomeChartResponse | null>(null);
const seedlingCountryResponse = ref<HomeChartResponse | null>(null);
const isolationQuarantineResponse = ref<HomeChartResponse | null>(null);
const grainKindHasError = ref(false);
const grainCountryHasError = ref(false);
const importedAgriculturalProductsHasError = ref(false);
const seedlingProductHasError = ref(false);
const seedlingCountryHasError = ref(false);
const isolationQuarantineHasError = ref(false);

const importedAgriculturalProductsFallbackChart: ModuleVisualizationChart = {
  title: "进口农产品：1,876",
  subtitle: "待下任务书",
  mode: "bar",
  xLabel: "任务类型",
  yLabel: "待下任务书",
  items: [
    { name: "水果", value: "128", percent: 64 },
    { name: "肉类", value: "96", percent: 48 },
    { name: "水产", value: "84", percent: 42 },
    { name: "植物种苗", value: "72", percent: 36 }
  ]
};

const seedlingProductFallbackChart: ModuleVisualizationChart = {
  title: "产品分布情况",
  subtitle: "按种苗产品类型统计",
  mode: "pie",
  xLabel: "产品类型",
  yLabel: "进口批次",
  items: [
    { name: "观赏植物", value: "300", percent: 30 },
    { name: "水果种苗", value: "250", percent: 25 },
    { name: "蔬菜种苗", value: "200", percent: 20 },
    { name: "花卉种苗", value: "150", percent: 15 },
    { name: "其他种苗", value: "100", percent: 10 }
  ]
};

const seedlingCountryFallbackChart: ModuleVisualizationChart = {
  title: "原产国家地区分布情况",
  subtitle: "按原产国家地区统计进口批次",
  mode: "bar",
  xLabel: "原产国家地区",
  yLabel: "进口批次",
  items: [
    { name: "荷兰", value: "150", percent: 100 },
    { name: "美国", value: "120", percent: 80 },
    { name: "日本", value: "100", percent: 67 },
    { name: "韩国", value: "80", percent: 53 },
    { name: "德国", value: "70", percent: 47 },
    { name: "法国", value: "60", percent: 40 },
    { name: "意大利", value: "50", percent: 33 },
    { name: "西班牙", value: "40", percent: 27 }
  ]
};

const isolationQuarantineFallbackChart: ModuleVisualizationChart = {
  title: "隔离检疫：8,320批次",
  subtitle: "最近6个月隔离检疫批次数量",
  mode: "bar",
  xLabel: "月份",
  yLabel: "隔离检疫批次",
  items: [
    { name: "1月", value: "6000", percent: 72 },
    { name: "2月", value: "6500", percent: 78 },
    { name: "3月", value: "7000", percent: 84 },
    { name: "4月", value: "7500", percent: 90 },
    { name: "5月", value: "8000", percent: 96 },
    { name: "6月", value: "8320", percent: 100 }
  ]
};

const grainKindFallbackChart: ModuleVisualizationChart = {
  title: "进境粮食种类统计进口情况重量（吨）",
  subtitle: "按粮食品类统计进口重量",
  mode: "bar",
  xLabel: "粮食品类",
  yLabel: "进口重量（吨）",
  items: [
    { name: "小麦", value: "500000", percent: 83 },
    { name: "玉米", value: "450000", percent: 75 },
    { name: "大豆", value: "600000", percent: 100 },
    { name: "大米", value: "300000", percent: 50 },
    { name: "高粱", value: "250000", percent: 42 },
    { name: "大麦", value: "200000", percent: 33 },
    { name: "燕麦", value: "150000", percent: 25 },
    { name: "黑麦", value: "100000", percent: 17 }
  ]
};

const grainCountryFallbackChart: ModuleVisualizationChart = {
  title: "进境粮食来源国统计进口粮食情况重量（吨）",
  subtitle: "按来源国统计进口重量",
  mode: "bar",
  xLabel: "来源国",
  yLabel: "进口重量（吨）",
  items: [
    { name: "美国", value: "800000", percent: 100 },
    { name: "加拿大", value: "600000", percent: 75 },
    { name: "澳大利亚", value: "500000", percent: 63 },
    { name: "巴西", value: "450000", percent: 56 },
    { name: "阿根廷", value: "400000", percent: 50 },
    { name: "俄罗斯", value: "350000", percent: 44 },
    { name: "乌克兰", value: "300000", percent: 38 },
    { name: "泰国", value: "250000", percent: 31 }
  ]
};

const effectiveGrainKindChart = computed(() => {
  if (!grainKindHasError.value && grainKindResponse.value) {
    return responseToChart(grainKindFallbackChart, grainKindResponse.value, {
      title: "进境粮食种类统计进口情况重量（吨）",
      subtitle:
        grainKindResponse.value.data.chartRemark ?? "按粮食品类统计进口重量",
      mode: "bar"
    });
  }

  return grainKindHasError.value ? grainKindFallbackChart : createEmptyChart(grainKindFallbackChart);
});

const effectiveGrainCountryChart = computed(() => {
  if (!grainCountryHasError.value && grainCountryResponse.value) {
    return responseToChart(grainCountryFallbackChart, grainCountryResponse.value, {
      title: "进境粮食来源国统计进口粮食情况重量（吨）",
      subtitle:
        grainCountryResponse.value.data.chartRemark ?? "按来源国统计进口重量",
      mode: "bar"
    });
  }

  return grainCountryHasError.value
    ? grainCountryFallbackChart
    : createEmptyChart(grainCountryFallbackChart);
});

const blocks = computed<readonly SectionBlock[]>(() => {
  if (activeTab.value === "粮食") {
    return [
      {
        title: "进境粮食种类统计进口情况重量（吨）",
        icon: "▥",
        chart: effectiveGrainKindChart.value,
        span: 2
      },
      {
        title: "进境粮食来源国统计进口粮食情况重量（吨）",
        icon: "▥",
        chart: effectiveGrainCountryChart.value,
        span: 2
      }
    ];
  }

  if (activeTab.value === "进口农产品") {
    return [
      {
        title: "进口农产品：1,876",
        icon: "▧",
        chart: effectiveImportedAgriculturalProductsChart.value,
        span: 2
      }
    ];
  }

  if (activeTab.value === "种苗") {
    return [
      {
        title: "产品分布情况",
        icon: "▨",
        chart: effectiveSeedlingProductChart.value
      },
      {
        title: "原产国家地区分布情况",
        icon: "▨",
        chart: effectiveSeedlingCountryChart.value
      }
    ];
  }

  return [
    {
      title: "隔离检疫：8,320批次",
      icon: "▩",
      chart: effectiveIsolationQuarantineChart.value,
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

  if (tab === "进口农产品") {
    const result = await fetchHomeChartResponse({
      chartType: "post_entry_imported_agricultural_products"
    }).then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason) => ({ status: "rejected" as const, reason })
    );

    if (result.status === "fulfilled") {
      importedAgriculturalProductsResponse.value = result.value;
    } else {
      importedAgriculturalProductsHasError.value = true;
      console.log("进境后进口农产品数据请求失败", result.reason);
    }

    return;
  }

  if (tab === "种苗") {
    const [productResult, countryResult] = await Promise.allSettled([
      fetchHomeChartResponse({ chartType: "post_entry_seedlings" }),
      fetchHomeChartResponse({ chartType: "post_entry_seedlings", chartOrder: 2 })
    ]);

    if (productResult.status === "fulfilled") {
      seedlingProductResponse.value = productResult.value;
    } else {
      seedlingProductHasError.value = true;
      console.log("进境后种苗图表1数据请求失败", productResult.reason);
    }

    if (countryResult.status === "fulfilled") {
      seedlingCountryResponse.value = countryResult.value;
    } else {
      seedlingCountryHasError.value = true;
      console.log("进境后种苗图表2数据请求失败", countryResult.reason);
    }

    return;
  }

  if (tab === "隔离检疫") {
    const result = await fetchHomeChartResponse({
      chartType: "post_entry_isolation_quarantine"
    }).then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason) => ({ status: "rejected" as const, reason })
    );

    if (result.status === "fulfilled") {
      isolationQuarantineResponse.value = result.value;
    } else {
      isolationQuarantineHasError.value = true;
      console.log("进境后隔离检疫数据请求失败", result.reason);
    }

    return;
  }

  const [kindResult, countryResult] = await Promise.allSettled([
    fetchHomeChartResponse({ chartType: "post_entry_grain" }),
    fetchHomeChartResponse({ chartType: "post_entry_grain", chartOrder: 2 })
  ]);

  if (kindResult.status === "fulfilled") {
    grainKindResponse.value = kindResult.value;
  } else {
    grainKindHasError.value = true;
    console.log("进境后粮食图表1数据请求失败", kindResult.reason);
  }

  if (countryResult.status === "fulfilled") {
    grainCountryResponse.value = countryResult.value;
  } else {
    grainCountryHasError.value = true;
    console.log("进境后粮食图表2数据请求失败", countryResult.reason);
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

const effectiveImportedAgriculturalProductsChart = computed(() => {
  if (!importedAgriculturalProductsHasError.value && importedAgriculturalProductsResponse.value) {
    return responseToChart(importedAgriculturalProductsFallbackChart, importedAgriculturalProductsResponse.value, {
      title: "进口农产品：1,876",
      subtitle:
        importedAgriculturalProductsResponse.value.data.chartRemark ?? "最近6个月进口农产品数量",
      mode: "bar"
    });
  }

  return importedAgriculturalProductsHasError.value
    ? importedAgriculturalProductsFallbackChart
    : createEmptyChart(importedAgriculturalProductsFallbackChart);
});

const effectiveSeedlingProductChart = computed(() => {
  if (!seedlingProductHasError.value && seedlingProductResponse.value) {
    return responseToChart(seedlingProductFallbackChart, seedlingProductResponse.value, {
      title: "产品分布情况",
      subtitle:
        seedlingProductResponse.value.data.chartRemark ?? "按种苗产品类型统计",
      mode: "pie"
    });
  }

  return seedlingProductHasError.value
    ? seedlingProductFallbackChart
    : createEmptyChart(seedlingProductFallbackChart);
});

const effectiveSeedlingCountryChart = computed(() => {
  if (!seedlingCountryHasError.value && seedlingCountryResponse.value) {
    return responseToChart(seedlingCountryFallbackChart, seedlingCountryResponse.value, {
      title: "原产国家地区分布情况",
      subtitle:
        seedlingCountryResponse.value.data.chartRemark ?? "按原产国家地区统计进口批次",
      mode: "bar"
    });
  }

  return seedlingCountryHasError.value
    ? seedlingCountryFallbackChart
    : createEmptyChart(seedlingCountryFallbackChart);
});

const effectiveIsolationQuarantineChart = computed(() => {
  if (!isolationQuarantineHasError.value && isolationQuarantineResponse.value) {
    return responseToChart(isolationQuarantineFallbackChart, isolationQuarantineResponse.value, {
      title: "隔离检疫：8,320批次",
      subtitle:
        isolationQuarantineResponse.value.data.chartRemark ?? "最近6个月隔离检疫批次数量",
      mode: "bar"
    });
  }

  return isolationQuarantineHasError.value
    ? isolationQuarantineFallbackChart
    : createEmptyChart(isolationQuarantineFallbackChart);
});

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}
</script>

<template>
  <SectionPage
    eyebrow="进境后"
    title="后续监管与隔离检疫分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
