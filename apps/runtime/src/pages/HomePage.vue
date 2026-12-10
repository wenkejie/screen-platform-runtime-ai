<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ChinaMapPanel from "../components/ChinaMapPanel.vue";
import EChartPanel from "../components/EChartPanel.vue";
import {
  type ChartItem,
  type DashboardModule,
  type DataPanelCard,
  type DynamicEvent,
  type MetricItem,
  type ModuleChart,
  type ModuleVisualizationChart,
} from "../mock/home";
import {
  applyHomeChartResponses,
  createEmptyHomeChartResponse,
  defaultHomeDashboardData,
  fetchChinaMapLicenseEvents,
  fetchHomeChartResponse,
  homeChartEndpointConfigs,
  isHomeDashboardUsingMock,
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
const quarantineApplicationEvents = ref<readonly DynamicEvent[]>([...homeDashboard.dynamicEvents]);
const pendingChartRequestKeys = new Set<string>();
let refreshVersion = 0;

const homeChartResponses = computed(() =>
  Object.values(homeChartResponseCache.value).filter(isHomeChartResponse)
);

const filteredLeftModules = computed(() =>
  applyHomeChartResponses(homeDashboard.leftModules, homeChartResponses.value, {
    emptyWhenMissing: !isHomeDashboardUsingMock()
  }).map((module) => scaleModule(module, props.multiplier))
);

const filteredRightModules = computed(() =>
  applyHomeChartResponses(homeDashboard.rightModules, homeChartResponses.value, {
    emptyWhenMissing: !isHomeDashboardUsingMock()
  }).map((module) => scaleModule(module, props.multiplier))
);

const filteredDynamicEvents = computed(() => quarantineApplicationEvents.value);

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
  void loadQuarantineApplicationEvents(refreshVersion);
}

async function loadQuarantineApplicationEvents(version: number): Promise<void> {
  try {
    const events = await fetchChinaMapLicenseEvents();

    if (version !== refreshVersion) {
      return;
    }

    quarantineApplicationEvents.value = events;
  } catch (error) {
    console.warn("首页检疫审批许可证列表请求失败", error);

    if (version !== refreshVersion) {
      return;
    }

    // 真实接口失败时不回退 mock，保持空列表；mock 模式由 fetchChinaMapLicenseEvents 直接返回本地数据
    quarantineApplicationEvents.value = isHomeDashboardUsingMock()
      ? [...homeDashboard.dynamicEvents]
      : [];
  }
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

    if (version !== refreshVersion || isHomeDashboardUsingMock()) {
      return;
    }

    homeChartResponseCache.value = {
      ...homeChartResponseCache.value,
      [requestKey]: createEmptyHomeChartResponse(config.chartType, config.chartOrder)
    };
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

function isShowcaseMetricPanel(module: DashboardModule): boolean {
  const panel = getActivePanel(module.id);
  if (!panel || panel.layout !== "cards") {
    return false;
  }

  if (module.id === "library") {
    return true;
  }

  return module.id === "brain" && panel.title === "智能模型";
}

function isBrainEquipmentPanel(module: DashboardModule): boolean {
  const panel = getActivePanel(module.id);
  return module.id === "brain" && panel?.title === "智能装备";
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
    ...(item.title ? { title: item.title } : {}),
    ...(item.name ? { name: item.name } : {}),
    ...(item.icon ? { icon: item.icon } : {}),
    ...(item.accent ? { accent: item.accent } : {}),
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
              <div
                :class="[
                  'data-panel-body',
                  getActivePanel(module.id)?.layout === 'rows' ? 'layout-rows' : 'layout-cards',
                  isShowcaseMetricPanel(module) ? 'library-metric-grid' : undefined,
                  isBrainEquipmentPanel(module) ? 'brain-equipment-grid' : undefined
                ]"
              >
                <div
                  v-for="(item, itemIndex) in getActivePanel(module.id)?.items ?? []"
                  :key="`${item.label}-${itemIndex}`"
                  class="data-panel-item"
                  :class="[
                    item.accent ? `accent-${item.accent}` : undefined,
                    isShowcaseMetricPanel(module) ? 'library-metric-card' : undefined,
                    isBrainEquipmentPanel(module) ? 'brain-equipment-card' : undefined
                  ]"
                >
                  <div
                    v-if="isShowcaseMetricPanel(module)"
                    class="library-metric-icon"
                  >
                    {{ item.icon ?? (itemIndex === 0 ? "▣" : "⚙") }}
                  </div>
                  <div class="data-panel-label">{{ item.title ?? item.label }}</div>
                  <div
                    v-if="isShowcaseMetricPanel(module) || isBrainEquipmentPanel(module)"
                    class="library-metric-value-row"
                  >
                    <strong class="data-panel-value">{{ item.value }}</strong>
                    <em v-if="item.desc && !item.title" class="data-panel-desc">{{ item.desc }}</em>
                  </div>
                  <template v-else>
                    <strong class="data-panel-value">{{ item.value }}</strong>
                    <em v-if="item.desc && !item.title" class="data-panel-desc">{{ item.desc }}</em>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <div v-if="hasCharts(module)" class="module-chart-panel">
            <EChartPanel
              v-if="getActiveChart(module.id)"
              compact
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
        <h2>检疫审批许可证动态</h2>
        <div class="dynamic-list-viewport">
          <div class="dynamic-scroll-track">
            <ul class="dynamic-list">
              <li v-for="event in filteredDynamicEvents" :key="event.id">
                <span
                  >{{ event.applicationNo }} · {{ event.category }} · {{ event.status }}</span
                >
                <time>{{ event.applyTime }}</time>
              </li>
            </ul>
            <ul class="dynamic-list" aria-hidden="true">
              <li v-for="event in filteredDynamicEvents" :key="`copy-${event.id}`">
                <span
                  >{{ event.applicationNo }} · {{ event.category }} · {{ event.status }}</span
                >
                <time>{{ event.applyTime }}</time>
              </li>
            </ul>
          </div>
        </div>
      </aside>

      <!-- 暂时隐藏：今日放行 / 查验中 / 风险预警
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
      -->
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
              <div
                :class="[
                  'data-panel-body',
                  getActivePanel(module.id)?.layout === 'rows' ? 'layout-rows' : 'layout-cards',
                  isShowcaseMetricPanel(module) ? 'library-metric-grid' : undefined,
                  isBrainEquipmentPanel(module) ? 'brain-equipment-grid' : undefined
                ]"
              >
                <div
                  v-for="(item, itemIndex) in getActivePanel(module.id)?.items ?? []"
                  :key="`${item.label}-${itemIndex}`"
                  class="data-panel-item"
                  :class="[
                    item.accent ? `accent-${item.accent}` : undefined,
                    isShowcaseMetricPanel(module) ? 'library-metric-card' : undefined,
                    isBrainEquipmentPanel(module) ? 'brain-equipment-card' : undefined
                  ]"
                >
                  <div
                    v-if="isShowcaseMetricPanel(module)"
                    class="library-metric-icon"
                  >
                    {{ item.icon ?? (itemIndex === 0 ? "▣" : "⚙") }}
                  </div>
                  <div class="data-panel-label">{{ item.title ?? item.label }}</div>
                  <div
                    v-if="isShowcaseMetricPanel(module) || isBrainEquipmentPanel(module)"
                    class="library-metric-value-row"
                  >
                    <strong class="data-panel-value">{{ item.value }}</strong>
                    <em v-if="item.desc && !item.title" class="data-panel-desc">{{ item.desc }}</em>
                  </div>
                  <template v-else>
                    <strong class="data-panel-value">{{ item.value }}</strong>
                    <em v-if="item.desc && !item.title" class="data-panel-desc">{{ item.desc }}</em>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <div v-if="hasCharts(module)" class="module-chart-panel">
            <EChartPanel
              v-if="getActiveChart(module.id)"
              compact
              :chart="getActiveChart(module.id)!"
            />
          </div>
        </div>
      </article>
    </aside>
  </section>
</template>
