<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { fetchHomeChartResponse, toNumericAxis, type HomeChartResponse } from "../datasources/homeDashboard";

type TabKey = "智能模型" | "智能装备";
type BrainAccent = "cyan" | "green";

interface BrainMetricCard {
  readonly label: string;
  readonly value: string;
  readonly unit: string;
  readonly accent: BrainAccent;
}

interface BrainEquipmentCard {
  readonly label: string;
  readonly value: string;
  readonly unit: string;
  readonly accent: BrainAccent;
}

const tabs = ["智能模型", "智能装备"] as const;
const activeTab = ref<TabKey>("智能模型");
const loadedTabs = new Set<TabKey>();

const intelligentModelResponse = ref<HomeChartResponse | null>(null);
const intelligentEquipmentResponse = ref<HomeChartResponse | null>(null);
const intelligentModelHasError = ref(false);
const intelligentEquipmentHasError = ref(false);

const fallbackModelCards: readonly BrainMetricCard[] = [
  { label: "已部署智能模型", value: "24", unit: "个", accent: "cyan" },
  { label: "建设中智能模型", value: "12", unit: "个", accent: "green" }
];

const fallbackEquipmentCards: readonly BrainEquipmentCard[] = [
  { label: "粮食自动抽采样设备数量", value: "72", unit: "台/套", accent: "cyan" },
  { label: "应用口岸数量", value: "20", unit: "个", accent: "green" },
  { label: "智能识别设备数量", value: "400", unit: "台/套", accent: "cyan" },
  { label: "应用口岸数量", value: "30", unit: "个", accent: "green" },
  { label: "智能查验设备数量", value: "16", unit: "台/套", accent: "cyan" },
  { label: "应用口岸数量", value: "11", unit: "个", accent: "green" },
  { label: "智能监测类设备数量", value: "100", unit: "台/套", accent: "cyan" },
  { label: "应用口岸数量", value: "10", unit: "个", accent: "green" }
];

const modelCards = computed<readonly BrainMetricCard[]>(() => {
  if (intelligentModelHasError.value) {
    return fallbackModelCards;
  }

  const response = intelligentModelResponse.value;
  if (!response || response.data.xAxis.length === 0) {
    return fallbackModelCards;
  }

  const values = toNumericAxis(response.data.yAxis);

  return response.data.xAxis.slice(0, 2).map((label, index) => ({
    label: normalizeModelLabel(label, index),
    value: formatNumber(values[index] ?? 0),
    unit: "个",
    accent: (index === 0 ? "cyan" : "green") as BrainAccent
  }));
});

const equipmentCards = computed<readonly BrainEquipmentCard[]>(() => {
  if (intelligentEquipmentHasError.value) {
    return fallbackEquipmentCards;
  }

  const response = intelligentEquipmentResponse.value;
  if (!response || response.data.xAxis.length === 0) {
    return fallbackEquipmentCards;
  }

  return buildEquipmentCards(response);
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

function buildEquipmentCards(response: HomeChartResponse): readonly BrainEquipmentCard[] {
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
    return rows.map((item) =>
      item.label.includes("口岸")
        ? {
            label: "应用口岸数量",
            value: formatNumber(item.value),
            unit: "个",
            accent: "green" as const
          }
        : {
            label: normalizeEquipmentLabel(item.label),
            value: formatNumber(item.value),
            unit: "台/套",
            accent: "cyan" as const
          }
    );
  }

  const equipmentOrder = ["粮食", "识别", "查验", "监测"] as const;

  const equipmentItems = rows
    .filter((item) => !item.label.includes("口岸"))
    .map((item, index) => ({
      label: normalizeEquipmentLabel(item.label),
      value: formatNumber(item.value),
      unit: "台/套" as const,
      accent: "cyan" as const,
      order: resolveEquipmentOrder(item.label, equipmentOrder, index)
    }))
    .sort((left, right) => left.order - right.order);

  const portItems = rows
    .filter((item) => item.label.includes("口岸"))
    .map((item, index) => ({
      label: "应用口岸数量",
      value: formatNumber(item.value),
      unit: "个" as const,
      accent: "green" as const,
      order: resolveEquipmentOrder(item.label, equipmentOrder, index)
    }))
    .sort((left, right) => left.order - right.order);

  // Prefer series-based port values when API returns equipment on xAxis and ports in series.
  const portSeries =
    response.data.series?.find((series) => series.name.includes("口岸")) ??
    response.data.series?.[1];

  if (equipmentItems.length > 0 && portItems.length === 0 && portSeries) {
    return equipmentItems.flatMap((equipment, index) => [
      {
        label: equipment.label,
        value: equipment.value,
        unit: equipment.unit,
        accent: equipment.accent
      },
      {
        label: "应用口岸数量",
        value: formatNumber(portSeries.data[index] ?? 0),
        unit: "个",
        accent: "green" as const
      }
    ]);
  }

  const pairedItems: BrainEquipmentCard[] = [];
  const pairCount = Math.max(equipmentItems.length, portItems.length);

  for (let index = 0; index < pairCount; index += 1) {
    const equipment = equipmentItems[index];
    const port = portItems[index];

    if (equipment) {
      pairedItems.push({
        label: equipment.label,
        value: equipment.value,
        unit: equipment.unit,
        accent: equipment.accent
      });
    }

    if (port) {
      pairedItems.push({
        label: port.label,
        value: port.value,
        unit: port.unit,
        accent: port.accent
      });
    }
  }

  return pairedItems.length > 0 ? pairedItems : fallbackEquipmentCards;
}

function resolveEquipmentOrder(
  label: string,
  keywords: readonly string[],
  fallbackIndex: number
): number {
  const matched = keywords.findIndex((keyword) => label.includes(keyword));
  return matched >= 0 ? matched : fallbackIndex;
}

function normalizeEquipmentLabel(label: string): string {
  if (label.includes("数量")) {
    return label;
  }

  return `${label}数量`;
}

function normalizeModelLabel(label: string, index: number): string {
  if (label.includes("已部署")) {
    return label.includes("智能模型") ? label : "已部署智能模型";
  }

  if (label.includes("建设中")) {
    return label.includes("智能模型") ? label : "建设中智能模型";
  }

  return fallbackModelCards[index]?.label ?? label;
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
        <i class="section-subtitle-icon" aria-hidden="true" />
        <strong>智能模型</strong>
      </header>

      <div v-if="modelCards.length > 0" class="one-brain-model-grid">
        <article
          v-for="card in modelCards"
          :key="card.label"
          class="one-brain-model-card"
          :class="`accent-${card.accent}`"
        >
          <span class="one-brain-model-label">{{ card.label }}</span>
          <div class="one-brain-model-value-row">
            <strong>{{ card.value }}</strong>
            <em>{{ card.unit }}</em>
          </div>
        </article>
      </div>
      <div v-else class="one-brain-empty">暂无数据</div>
    </section>

    <section v-else class="one-brain-panel one-brain-equipment-panel">
      <header class="one-brain-title">
        <i class="section-subtitle-icon" aria-hidden="true" />
        <strong>智能装备</strong>
      </header>

      <div v-if="equipmentCards.length > 0" class="one-brain-equipment-grid">
        <article
          v-for="(card, index) in equipmentCards"
          :key="`${card.label}-${index}`"
          class="one-brain-equipment-card"
          :class="`accent-${card.accent}`"
        >
          <span class="one-brain-equipment-label">{{ card.label }}</span>
          <div class="one-brain-equipment-value-row">
            <strong>{{ card.value }}</strong>
            <em>{{ card.unit }}</em>
          </div>
        </article>
      </div>
      <div v-else class="one-brain-empty">暂无数据</div>
    </section>
  </section>
</template>
