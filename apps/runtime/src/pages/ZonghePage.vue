<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import SectionPage, { type SectionBlock } from "./SectionPage.vue";
import { fetchHomeChartResponse, toNumericAxis, type HomeChartResponse } from "../datasources/homeDashboard";
import type { ModuleVisualizationChart } from "../mock/home";

type TabKey = "人员资质" | "境内企业" | "隔离场" | "有害生物";

const tabs = ["人员资质", "境内企业", "隔离场", "有害生物"] as const;
const activeTab = ref<TabKey>("人员资质");
const loadedTabs = new Set<TabKey>();

const personnelQualificationFirstResponse = ref<HomeChartResponse | null>(null);
const personnelQualificationSecondResponse = ref<HomeChartResponse | null>(null);
const domesticEnterpriseFirstResponse = ref<HomeChartResponse | null>(null);
const domesticEnterpriseSecondResponse = ref<HomeChartResponse | null>(null);
const isolationSiteResponse = ref<HomeChartResponse | null>(null);
const pestResponse = ref<HomeChartResponse | null>(null);

const personnelQualificationFirstHasError = ref(false);
const personnelQualificationSecondHasError = ref(false);
const domesticEnterpriseFirstHasError = ref(false);
const domesticEnterpriseSecondHasError = ref(false);
const isolationSiteHasError = ref(false);
const pestHasError = ref(false);

const personnelQualificationFirstFallbackChart: ModuleVisualizationChart = {
  title: "各类资质人员数量及占比",
  subtitle: "各类资质人员数量及占比",
  mode: "pie",
  xLabel: "资质类型",
  yLabel: "人员数量",
  pieStyle: "solid",
  legendPosition: "left",
  items: [
    { name: "签证兽医官", value: "320", percent: 100 },
    { name: "签证植物检疫官", value: "280", percent: 88 },
    { name: "动物现场检疫专家资质", value: "140", percent: 44 },
    { name: "动物现场检疫普通资质", value: "180", percent: 56 },
    { name: "植物现场检疫专家资质", value: "60", percent: 19 },
    { name: "植物现场检疫普通资质", value: "20", percent: 6 }
  ]
};

const personnelQualificationSecondFallbackChart: ModuleVisualizationChart = {
  title: "岗位资质人员数量",
  subtitle: "现场查验岗和证书签证岗资质数量",
  mode: "bar",
  xLabel: "岗位类型",
  yLabel: "资质数量",
  items: [
    { name: "现场查验岗", value: "460", percent: 100 },
    { name: "证书签证岗", value: "600", percent: 100 }
  ]
};

const domesticEnterpriseFirstFallbackChart: ModuleVisualizationChart = {
  title: "各注册备案状态企业总数量",
  subtitle: "各注册备案状态企业总数量",
  mode: "bar",
  xLabel: "备案状态",
  yLabel: "企业数量",
  items: [
    { name: "正常", value: "4567", percent: 100 },
    { name: "暂停", value: "123", percent: 3 },
    { name: "注销", value: "89", percent: 2 },
    { name: "过期", value: "234", percent: 5 },
    { name: "失效", value: "76", percent: 2 }
  ]
};

const domesticEnterpriseSecondFallbackChart: ModuleVisualizationChart = {
  title: "各直属海关境内企业数量",
  subtitle: "按直属关统计境内企业数量",
  mode: "pie",
  xLabel: "直属关",
  yLabel: "企业数量",
  pieStyle: "solid",
  legendPosition: "left",
  items: [
    { name: "上海海关", value: "1200", percent: 100 },
    { name: "深圳海关", value: "980", percent: 82 },
    { name: "广州海关", value: "860", percent: 72 },
    { name: "宁波海关", value: "740", percent: 62 },
    { name: "青岛海关", value: "650", percent: 54 }
  ]
};

const isolationSiteFallbackChart: ModuleVisualizationChart = {
  title: "隔离场",
  subtitle: "隔离场",
  mode: "line",
  xLabel: "月份",
  yLabel: "隔离场",
  items: [
    { name: "1月", value: "45", percent: 82 },
    { name: "2月", value: "48", percent: 87 },
    { name: "3月", value: "50", percent: 91 },
    { name: "4月", value: "52", percent: 95 },
    { name: "5月", value: "53", percent: 96 },
    { name: "6月", value: "55", percent: 100 }
  ]
};

const pestFallbackChart: ModuleVisualizationChart = {
  title: "有害生物",
  subtitle: "监测点",
  mode: "line",
  xLabel: "月份",
  yLabel: "监测点",
  items: [
    { name: "1月", value: "1100", percent: 89 },
    { name: "2月", value: "1150", percent: 93 },
    { name: "3月", value: "1180", percent: 96 },
    { name: "4月", value: "1200", percent: 97 },
    { name: "5月", value: "1220", percent: 99 },
    { name: "6月", value: "1234", percent: 100 }
  ]
};

const effectivePersonnelQualificationFirstChart = computed(() => {
  if (!personnelQualificationFirstHasError.value && personnelQualificationFirstResponse.value) {
    return responseToChart(
      personnelQualificationFirstFallbackChart,
      personnelQualificationFirstResponse.value,
      {
        title: "各类资质人员数量及占比",
        subtitle:
          personnelQualificationFirstResponse.value.data.chartRemark ?? "各类资质人员数量及占比",
        mode: "pie"
      }
    );
  }

  return createEmptyChart(personnelQualificationFirstFallbackChart);
});

const effectivePersonnelQualificationSecondChart = computed(() => {
  if (!personnelQualificationSecondHasError.value && personnelQualificationSecondResponse.value) {
    return responseToChart(
      personnelQualificationSecondFallbackChart,
      personnelQualificationSecondResponse.value,
      {
        title: "岗位资质人员数量",
        subtitle:
          personnelQualificationSecondResponse.value.data.chartRemark ??
          "现场查验岗和证书签证岗资质数量",
        mode: "bar"
      }
    );
  }

  return createEmptyChart(personnelQualificationSecondFallbackChart);
});

const effectiveDomesticEnterpriseFirstChart = computed(() => {
  if (!domesticEnterpriseFirstHasError.value && domesticEnterpriseFirstResponse.value) {
    return responseToChart(
      domesticEnterpriseFirstFallbackChart,
      domesticEnterpriseFirstResponse.value,
      {
        title: "各注册备案状态企业总数量",
        subtitle:
          domesticEnterpriseFirstResponse.value.data.chartRemark ?? "各注册备案状态企业总数量",
        mode: "bar"
      }
    );
  }

  return createEmptyChart(domesticEnterpriseFirstFallbackChart);
});

const effectiveDomesticEnterpriseSecondChart = computed(() => {
  if (!domesticEnterpriseSecondHasError.value && domesticEnterpriseSecondResponse.value) {
    return responseToChart(
      domesticEnterpriseSecondFallbackChart,
      domesticEnterpriseSecondResponse.value,
      {
        title: "各直属海关境内企业数量",
        subtitle:
          domesticEnterpriseSecondResponse.value.data.chartRemark ?? "按直属关统计境内企业数量",
        mode: "pie"
      }
    );
  }

  return createEmptyChart(domesticEnterpriseSecondFallbackChart);
});

const effectiveIsolationSiteChart = computed(() => {
  if (!isolationSiteHasError.value && isolationSiteResponse.value) {
    return responseToChart(isolationSiteFallbackChart, isolationSiteResponse.value, {
      title: "隔离场",
      subtitle: isolationSiteResponse.value.data.chartRemark ?? "隔离场",
      mode: "line"
    });
  }

  return createEmptyChart(isolationSiteFallbackChart);
});

const effectivePestChart = computed(() => {
  if (!pestHasError.value && pestResponse.value) {
    return responseToChart(pestFallbackChart, pestResponse.value, {
      title: "有害生物",
      subtitle: pestResponse.value.data.chartRemark ?? "监测点",
      mode: "line"
    });
  }

  return createEmptyChart(pestFallbackChart);
});

const blocks = computed<readonly SectionBlock[]>(() => {
  if (activeTab.value === "人员资质") {
    return [
      {
        title: "各类资质人员数量及占比",
        icon: "▣",
        chart: effectivePersonnelQualificationFirstChart.value
      },
      {
        title: "岗位资质人员数量",
        icon: "▣",
        chart: effectivePersonnelQualificationSecondChart.value
      }
    ];
  }

  if (activeTab.value === "境内企业") {
    return [
      {
        title: "各注册备案状态企业总数量",
        icon: "▧",
        chart: effectiveDomesticEnterpriseFirstChart.value
      },
      {
        title: "各直属海关境内企业数量",
        icon: "▧",
        chart: effectiveDomesticEnterpriseSecondChart.value
      }
    ];
  }

  if (activeTab.value === "隔离场") {
    return [
      {
        title: "隔离场",
        icon: "▨",
        chart: effectiveIsolationSiteChart.value,
        span: 2
      }
    ];
  }

  return [
    {
      title: "有害生物",
      icon: "▩",
      chart: effectivePestChart.value,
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

  if (tab === "人员资质") {
    const [firstResult, secondResult] = await Promise.allSettled([
      fetchHomeChartResponse({
        chartType: "comprehensive_personnel_qualification"
      }),
      fetchHomeChartResponse({
        chartType: "comprehensive_personnel_qualification",
        chartOrder: 2
      })
    ]);

    if (firstResult.status === "fulfilled") {
      personnelQualificationFirstResponse.value = firstResult.value;
    } else {
      personnelQualificationFirstHasError.value = true;
      console.log("综合人员资质图表1数据请求失败", firstResult.reason);
    }

    if (secondResult.status === "fulfilled") {
      personnelQualificationSecondResponse.value = secondResult.value;
    } else {
      personnelQualificationSecondHasError.value = true;
      console.log("综合人员资质图表2数据请求失败", secondResult.reason);
    }

    return;
  }

  if (tab === "境内企业") {
    const [firstResult, secondResult] = await Promise.allSettled([
      fetchHomeChartResponse({
        chartType: "comprehensive_domestic_enterprise"
      }),
      fetchHomeChartResponse({
        chartType: "comprehensive_domestic_enterprise",
        chartOrder: 2
      })
    ]);

    if (firstResult.status === "fulfilled") {
      domesticEnterpriseFirstResponse.value = firstResult.value;
    } else {
      domesticEnterpriseFirstHasError.value = true;
      console.log("综合境内企业图表1数据请求失败", firstResult.reason);
    }

    if (secondResult.status === "fulfilled") {
      domesticEnterpriseSecondResponse.value = secondResult.value;
    } else {
      domesticEnterpriseSecondHasError.value = true;
      console.log("综合境内企业图表2数据请求失败", secondResult.reason);
    }

    return;
  }

  if (tab === "隔离场") {
    const result = await fetchChart({
      chartType: "comprehensive_isolation_site"
    });

    if (result.status === "fulfilled") {
      isolationSiteResponse.value = result.value;
    } else {
      isolationSiteHasError.value = true;
      console.log("综合隔离场数据请求失败", result.reason);
    }

    return;
  }

  const result = await fetchChart({
    chartType: "comprehensive_pest"
  });

  if (result.status === "fulfilled") {
    pestResponse.value = result.value;
  } else {
    pestHasError.value = true;
    console.log("综合有害生物数据请求失败", result.reason);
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
  overrides: Partial<Pick<ModuleVisualizationChart, "title" | "subtitle" | "mode">>
): ModuleVisualizationChart {
  const values = toNumericAxis(response.data.yAxis);
  const max = Math.max(...values, 1);

  return {
    ...fallbackChart,
    ...overrides,
    total: formatNumber(values.reduce((sum, value) => sum + value, 0)),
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
    eyebrow="综合"
    title="综合资源与风险监管分屏"
    :tabs="tabs"
    :active-tab="activeTab"
    :blocks="blocks"
    @tab-change="setActiveTab"
  />
</template>
