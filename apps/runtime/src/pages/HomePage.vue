<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ChinaMapPanel from "../components/ChinaMapPanel.vue";
import EChartPanel from "../components/EChartPanel.vue";
import {
  type ChartItem,
  type DashboardModule,
  type DataPanelCard,
  type MetricItem,
  type ModuleChart,
  type ModuleVisualizationChart,
} from "../mock/home";
import {
  applyHomeChartResponses,
  defaultHomeDashboardData,
  fetchHomeChartResponse,
  homeChartEndpointConfigs,
  type HomeChartEndpointConfig,
  type HomeChartResponse,
  type HomeDashboardData
} from "../datasources/homeDashboard";

const props = defineProps<{
  readonly viewKey: string;
  readonly refreshKey: number;
  readonly selectedTimeRange: string;
  readonly selectedRegion: string;
  readonly multiplier: number;
  readonly regionLabel: string;
}>();

const homeDashboard = defaultHomeDashboardData satisfies HomeDashboardData;
const homeChartResponseCache = ref<Partial<Record<string, HomeChartResponse>>>({});
const pendingChartRequestKeys = new Set<string>();
let refreshVersion = 0;

const homeChartResponses = computed(() =>
  Object.values(homeChartResponseCache.value).filter(isHomeChartResponse)
);

const filteredLeftModules = computed(() =>
  applyHomeChartResponses(homeDashboard.leftModules, homeChartResponses.value).map((module) =>
    scaleModule(module, props.multiplier)
  )
);

const filteredRightModules = computed(() =>
  applyHomeChartResponses(homeDashboard.rightModules, homeChartResponses.value).map((module) =>
    scaleModule(module, props.multiplier)
  )
);

const filteredCenterStats = computed(() => ({
  ...homeDashboard.centerStats,
  total: scaleValue(homeDashboard.centerStats.total, props.multiplier),
  summary: homeDashboard.centerStats.summary.map((item) => ({
    ...item,
    value: scaleValue(item.value, props.multiplier)
  }))
}));

const filteredDynamicEvents = computed(() =>
  homeDashboard.dynamicEvents.map((event, index) => ({
    ...event,
    id: `${event.id}-${props.selectedTimeRange}-${props.selectedRegion}`,
    customs: props.selectedRegion === "all" ? event.customs : props.regionLabel,
    time: shiftTime(event.time, index, props.multiplier)
  }))
);

const allModules = computed(() => [...filteredLeftModules.value, ...filteredRightModules.value]);

const moduleChartIndex = ref<Record<string, number>>(
  Object.fromEntries([...homeDashboard.leftModules, ...homeDashboard.rightModules].map((module) => [module.id, 0])) as Record<string, number>
);

watch(
  () => [props.viewKey, props.refreshKey],
  () => {
    refreshHomeChartResponses();
  },
  { immediate: true }
);

function refreshHomeChartResponses(): void {
  refreshVersion += 1;
  pendingChartRequestKeys.clear();
  homeChartResponseCache.value = {};
  void loadVisibleHomeChartResponses(refreshVersion);
}

async function loadVisibleHomeChartResponses(version: number): Promise<void> {
  await Promise.allSettled(
    [...homeDashboard.leftModules, ...homeDashboard.rightModules].map((module) =>
      loadModuleChartResponse(module.id, moduleChartIndex.value[module.id] ?? 0, version)
    )
  );
}

async function loadModuleChartResponse(
  moduleId: string,
  activeIndex: number,
  version = refreshVersion
): Promise<void> {
  const config = findActiveModuleChartConfig(moduleId, activeIndex);

  if (!config || config.categoryCode === "china_map") {
    return;
  }

  const requestKey = createChartRequestKey(config);
  if (homeChartResponseCache.value[requestKey] || pendingChartRequestKeys.has(requestKey)) {
    return;
  }

  pendingChartRequestKeys.add(requestKey);

  try {
    const response = await fetchHomeChartResponse({
      chartType: config.chartType,
      chartOrder: config.chartOrder
    });

    if (version !== refreshVersion) {
      return;
    }

    homeChartResponseCache.value = {
      ...homeChartResponseCache.value,
      [requestKey]: response
    };
  } catch (error) {
    console.warn(`首页图表请求失败：${config.chartType}`, error);
  } finally {
    pendingChartRequestKeys.delete(requestKey);
  }
}

function getActiveChart(moduleId: string) {
  const module = allModules.value.find((item) => item.id === moduleId);
  const index = moduleChartIndex.value[moduleId] ?? 0;
  return module?.charts?.[index];
}

function getActivePanel(moduleId: string) {
  const module = allModules.value.find((item) => item.id === moduleId);
  const index = moduleChartIndex.value[moduleId] ?? 0;
  return module?.panels?.[index];
}

function getActiveTabIndex(moduleId: string) {
  return moduleChartIndex.value[moduleId] ?? 0;
}

function setActiveTabIndex(moduleId: string, index: number) {
  moduleChartIndex.value[moduleId] = index;
  void loadModuleChartResponse(moduleId, index);
}

function hasPanels(module: DashboardModule): boolean {
  return Boolean(module.panels?.length);
}

function hasCharts(module: DashboardModule): boolean {
  return Boolean(module.charts?.length);
}

function findActiveModuleChartConfig(
  moduleId: string,
  activeIndex: number
): HomeChartEndpointConfig | undefined {
  const module = [...homeDashboard.leftModules, ...homeDashboard.rightModules].find(
    (item) => item.id === moduleId
  );
  const activeTitle = module?.charts?.[activeIndex]?.title ?? module?.panels?.[activeIndex]?.title;

  if (!module || !activeTitle) {
    return undefined;
  }

  return homeChartEndpointConfigs.find(
    (config) => config.categoryName === module.title && config.name === activeTitle
  );
}

function createChartRequestKey(config: HomeChartEndpointConfig): string {
  return `${config.chartType}:${config.chartOrder}`;
}

function isHomeChartResponse(response: HomeChartResponse | undefined): response is HomeChartResponse {
  return Boolean(response);
}

function scaleModule(module: DashboardModule, multiplier: number): DashboardModule {
  const scaledChart = module.chart ? scaleModuleChart(module.chart, multiplier) : undefined;
  const scaledCharts = module.charts?.map((chart) => scaleVisualizationChart(chart, multiplier));
  const scaledPanels = module.panels?.map((panel) => ({
    title: panel.title,
    layout: panel.layout,
    items: panel.items.map((item) => scaleDataPanelCard(item, multiplier))
  }));

  return {
    ...module,
    metrics: module.metrics.map((metric) => scaleMetric(metric, multiplier)),
    ...(scaledChart ? { chart: scaledChart } : {}),
    ...(scaledCharts ? { charts: scaledCharts } : {}),
    ...(scaledPanels ? { panels: scaledPanels } : {})
  };
}

function scaleMetric(metric: MetricItem, multiplier: number): MetricItem {
  return {
    ...metric,
    value: scaleValue(metric.value, multiplier)
  };
}

function scaleModuleChart(chart: ModuleChart, multiplier: number): ModuleChart {
  return {
    ...chart,
    total: scaleValue(chart.total, multiplier),
    items: chart.items.map((item) => scaleChartItem(item, multiplier))
  };
}

function scaleVisualizationChart(
  chart: ModuleVisualizationChart,
  multiplier: number
): ModuleVisualizationChart {
  const total = chart.total ? scaleValue(chart.total, multiplier) : undefined;

  return {
    ...chart,
    ...(total ? { total } : {}),
    items: chart.items.map((item) => scaleChartItem(item, multiplier))
  };
}

function scaleChartItem(item: ChartItem, multiplier: number): ChartItem {
  const segments = item.segments?.map((segment) => ({
    name: segment.name,
    value: Math.max(0, Math.round(segment.value * multiplier))
  }));

  return {
    name: item.name,
    value: scaleValue(item.value, multiplier),
    percent: Math.min(100, Math.max(8, Math.round(item.percent * multiplier))),
    ...(segments ? { segments } : {})
  };
}

function scaleDataPanelCard(item: DataPanelCard, multiplier: number): DataPanelCard {
  const desc = item.desc ? scaleValue(item.desc, multiplier) : undefined;

  return {
    label: item.label,
    value: scaleValue(item.value, multiplier),
    ...(desc ? { desc } : {})
  };
}

function scaleValue(value: string, multiplier: number): string {
  const match = value.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match || match.index === undefined) {
    return value;
  }

  const rawNumber = match[0];
  const normalized = Number(rawNumber.replace(/,/g, ""));
  if (!Number.isFinite(normalized)) {
    return value;
  }

  const scaled = normalized * multiplier;
  const formatted = rawNumber.includes(".")
    ? scaled.toFixed(1)
    : Math.round(scaled).toLocaleString("en-US");

  return `${value.slice(0, match.index)}${formatted}${value.slice(match.index + rawNumber.length)}`;
}

function shiftTime(time: string, index: number, multiplier: number): string {
  const [hour = "0", minute = "0"] = time.split(":");
  const baseMinutes = Number(hour) * 60 + Number(minute);
  const shifted = (baseMinutes + index * 3 + Math.round(multiplier * 5)) % (24 * 60);
  const shiftedHour = Math.floor(shifted / 60).toString().padStart(2, "0");
  const shiftedMinute = (shifted % 60).toString().padStart(2, "0");
  return `${shiftedHour}:${shiftedMinute}`;
}
</script>

<template>
  <section class="dashboard-layout">
    <aside class="side-column">
      <article
        v-for="module in filteredLeftModules"
        :key="module.id"
        class="module-card"
        :class="{ 'module-card-chart': hasCharts(module) || hasPanels(module) }"
      >
        <div class="module-title">
          <span class="module-title-main">
            <span class="module-icon">{{ module.icon }}</span>
            {{ module.title }}
          </span>
          <span v-if="hasCharts(module) || hasPanels(module)" class="module-tabs module-tabs-link">
            <button
              v-for="(tab, tabIndex) in module.tabs"
              :key="tab"
              type="button"
              class="module-tab-link"
              :class="{ active: getActiveTabIndex(module.id) === tabIndex }"
              @click="setActiveTabIndex(module.id, tabIndex)"
            >
              {{ tab }}
            </button>
          </span>
          <span v-else class="module-tabs">
            {{ module.tabs.join(" / ") }}
          </span>
        </div>

        <div class="module-body">
          <div v-if="hasPanels(module)" class="module-data-panel">
            <div v-if="getActivePanel(module.id)" class="data-panel active">
              <div class="data-panel-title">{{ getActivePanel(module.id)?.title }}</div>
              <div
                :class="[
                  'data-panel-body',
                  getActivePanel(module.id)?.layout === 'rows' ? 'layout-rows' : 'layout-cards'
                ]"
              >
                <div
                  v-for="item in getActivePanel(module.id)?.items ?? []"
                  :key="item.label"
                  class="data-panel-item"
                >
                  <div class="data-panel-label">{{ item.label }}</div>
                  <strong class="data-panel-value">{{ item.value }}</strong>
                  <em v-if="item.desc" class="data-panel-desc">{{ item.desc }}</em>
                </div>
              </div>
            </div>
          </div>

          <div v-if="hasCharts(module)" class="module-chart-panel">
            <EChartPanel
              v-if="getActiveChart(module.id)"
              :chart="getActiveChart(module.id)!"
            />
          </div>
        </div>
      </article>
    </aside>

    <section class="map-panel" aria-label="全国业务动态">
      <div class="map-visual">
        <div class="map-grid" />
        <ChinaMapPanel
          :key="`${selectedTimeRange}-${selectedRegion}`"
        />
      </div>

      <aside class="dynamic-panel">
        <h2>动态（关联关区/品类）实时滚动</h2>
        <div class="dynamic-list-viewport">
          <div class="dynamic-scroll-track">
            <ul class="dynamic-list">
              <li v-for="event in filteredDynamicEvents" :key="event.id">
                <span>{{ event.customs }} - {{ event.category }} - {{ event.status }}</span>
                <time>{{ event.time }}</time>
              </li>
            </ul>
            <ul class="dynamic-list" aria-hidden="true">
              <li v-for="event in filteredDynamicEvents" :key="`copy-${event.id}`">
                <span>{{ event.customs }} - {{ event.category }} - {{ event.status }}</span>
                <time>{{ event.time }}</time>
              </li>
            </ul>
          </div>
        </div>
      </aside>

      <aside class="stats-panel">
        <div
          v-for="stat in filteredCenterStats.summary"
          :key="stat.label"
          class="stat-item"
        >
          <span>{{ stat.label }}</span>
          <strong>{{ stat.value }}</strong>
          <em>{{ stat.change }}</em>
        </div>
      </aside>
    </section>

    <aside class="side-column">
      <article
        v-for="module in filteredRightModules"
        :key="module.id"
        class="module-card"
        :class="{ 'module-card-chart': hasCharts(module) || hasPanels(module) }"
      >
        <div class="module-title">
          <span class="module-title-main">
            <span class="module-icon">{{ module.icon }}</span>
            {{ module.title }}
          </span>
          <span v-if="hasCharts(module) || hasPanels(module)" class="module-tabs module-tabs-link">
            <button
              v-for="(tab, tabIndex) in module.tabs"
              :key="tab"
              type="button"
              class="module-tab-link"
              :class="{ active: getActiveTabIndex(module.id) === tabIndex }"
              @click="setActiveTabIndex(module.id, tabIndex)"
            >
              {{ tab }}
            </button>
          </span>
          <span v-else class="module-tabs">{{ module.tabs.join(" / ") }}</span>
        </div>

        <div class="module-body">
          <div v-if="hasPanels(module)" class="module-data-panel">
            <div v-if="getActivePanel(module.id)" class="data-panel active">
              <div class="data-panel-title">{{ getActivePanel(module.id)?.title }}</div>
              <div
                :class="[
                  'data-panel-body',
                  getActivePanel(module.id)?.layout === 'rows' ? 'layout-rows' : 'layout-cards'
                ]"
              >
                <div
                  v-for="item in getActivePanel(module.id)?.items ?? []"
                  :key="item.label"
                  class="data-panel-item"
                >
                  <div class="data-panel-label">{{ item.label }}</div>
                  <strong class="data-panel-value">{{ item.value }}</strong>
                  <em v-if="item.desc" class="data-panel-desc">{{ item.desc }}</em>
                </div>
              </div>
            </div>
          </div>

          <div v-if="hasCharts(module)" class="module-chart-panel">
            <EChartPanel
              v-if="getActiveChart(module.id)"
              :chart="getActiveChart(module.id)!"
            />
          </div>
        </div>
      </article>
    </aside>
  </section>
</template>
