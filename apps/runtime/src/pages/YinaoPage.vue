<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { fetchHomeChartResponse, type HomeChartResponse } from "../datasources/homeDashboard";

type TabKey = "智能模型" | "智能装备";

interface BrainMetricCard {
  readonly label: string;
  readonly value: string;
}

interface BrainEquipmentRow {
  readonly label: string;
  readonly value: string;
  readonly portLabel: string;
  readonly portValue: string;
}

const tabs = ["智能模型", "智能装备"] as const;
const activeTab = ref<TabKey>("智能模型");
const loadedTabs = new Set<TabKey>();

const intelligentModelResponse = ref<HomeChartResponse | null>(null);
const intelligentEquipmentResponse = ref<HomeChartResponse | null>(null);
const intelligentModelHasError = ref(false);
const intelligentEquipmentHasError = ref(false);

const modelCards = computed<readonly BrainMetricCard[]>(() => {
  if (intelligentModelHasError.value || !intelligentModelResponse.value) {
    return [];
  }

  return intelligentModelResponse.value.data.xAxis.slice(0, 2).map((label, index) => ({
    label,
    value: formatNumber(intelligentModelResponse.value?.data.yAxis[index] ?? 0)
  }));
});

const equipmentRows = computed<readonly BrainEquipmentRow[]>(() => {
  if (intelligentEquipmentHasError.value || !intelligentEquipmentResponse.value) {
    return [];
  }

  const response = intelligentEquipmentResponse.value;
  const portSeries =
    response.data.series?.find((series) => series.name.includes("口岸")) ??
    response.data.series?.[1];

  return response.data.xAxis.map((label, index) => ({
    label,
    value: formatEquipmentValue(response.data.yAxis[index]),
    portLabel: portSeries?.name ?? "应用口岸数量",
    portValue: formatPortValue(portSeries?.data[index])
  }));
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

  if (tab === "智能模型") {
    const result = await fetchChart({
      chartType: "one_brain_intelligent_model"
    });

    if (result.status === "fulfilled") {
      intelligentModelResponse.value = result.value;
    } else {
      intelligentModelHasError.value = true;
      console.log("一脑智能模型数据请求失败", result.reason);
    }

    return;
  }

  const result = await fetchChart({
    chartType: "one_brain_intelligent_equipment"
  });

  if (result.status === "fulfilled") {
    intelligentEquipmentResponse.value = result.value;
  } else {
    intelligentEquipmentHasError.value = true;
    console.log("一脑智能装备数据请求失败", result.reason);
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

function formatEquipmentValue(value: number | undefined): string {
  if (value === undefined) {
    return "";
  }

  return `${formatNumber(value)}台/套`;
}

function formatPortValue(value: number | undefined): string {
  if (value === undefined) {
    return "";
  }

  return formatNumber(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}
</script>

<template>
  <section class="section-screen one-brain-screen">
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

    <section v-if="activeTab === '智能模型'" class="one-brain-panel one-brain-model-panel">
      <header class="one-brain-title">
        <span>脑</span>
        <strong>智能模型数量</strong>
      </header>

      <div v-if="modelCards.length > 0" class="one-brain-model-grid">
        <article v-for="card in modelCards" :key="card.label" class="one-brain-model-card">
          <span>{{ card.label }}</span>
          <strong>{{ card.value }}</strong>
          <em>↑</em>
        </article>
      </div>
      <div v-else class="one-brain-empty">暂无数据</div>
    </section>

    <section v-else class="one-brain-panel one-brain-equipment-panel">
      <header class="one-brain-title">
        <span>工</span>
        <strong>智能装备</strong>
      </header>

      <div v-if="equipmentRows.length > 0" class="one-brain-equipment-list">
        <article v-for="row in equipmentRows" :key="row.label" class="one-brain-equipment-row">
          <div class="one-brain-equipment-primary">
            <span>{{ row.label }}</span>
            <strong>{{ row.value }}</strong>
          </div>
          <div class="one-brain-equipment-port">
            <span>{{ row.portLabel }}</span>
            <strong>{{ row.portValue }}</strong>
            <em>↑</em>
          </div>
        </article>
      </div>
      <div v-else class="one-brain-empty">暂无数据</div>
    </section>
  </section>
</template>
