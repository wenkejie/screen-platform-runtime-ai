<script setup lang="ts">
import { computed, ref } from "vue";
import ChinaMapPanel from "./components/ChinaMapPanel.vue";
import EChartPanel from "./components/EChartPanel.vue";
import {
  centerStats,
  dynamicEvents,
  type ChartItem,
  type DashboardModule,
  type DataPanelCard,
  type MetricItem,
  type ModuleChart,
  type ModuleVisualizationChart,
  leftModules,
  rightModules
} from "./mock/home";

const timeRangeOptions = [
  { label: "2026-01-01 至 2026-03-05", value: "q1", multiplier: 1 },
  { label: "2026-03-06 至 2026-05-31", value: "q2", multiplier: 1.14 },
  { label: "2026-06-01 至 2026-07-16", value: "q3", multiplier: 0.88 }
] as const;

const regionOptions = [
  { label: "总署", value: "all", multiplier: 1 },
  { label: "上海海关", value: "shanghai", multiplier: 0.42 },
  { label: "深圳海关", value: "shenzhen", multiplier: 0.36 },
  { label: "广州海关", value: "guangzhou", multiplier: 0.31 }
] as const;

const selectedTimeRange = ref(timeRangeOptions[0].value);
const selectedRegion = ref(regionOptions[0].value);

const queryMultiplier = computed(() => {
  const time = timeRangeOptions.find((item) => item.value === selectedTimeRange.value);
  const region = regionOptions.find((item) => item.value === selectedRegion.value);
  return (time?.multiplier ?? 1) * (region?.multiplier ?? 1);
});

const filteredLeftModules = computed(() =>
  leftModules.map((module) => scaleModule(module, queryMultiplier.value))
);

const filteredRightModules = computed(() =>
  rightModules.map((module) => scaleModule(module, queryMultiplier.value))
);

const filteredCenterStats = computed(() => ({
  ...centerStats,
  total: scaleValue(centerStats.total, queryMultiplier.value),
  summary: centerStats.summary.map((item) => ({
    ...item,
    value: scaleValue(item.value, queryMultiplier.value)
  }))
}));

const filteredDynamicEvents = computed(() =>
  dynamicEvents.map((event, index) => ({
    ...event,
    id: `${event.id}-${selectedTimeRange.value}-${selectedRegion.value}`,
    customs: selectedRegion.value === "all" ? event.customs : regionLabel(selectedRegion.value),
    time: shiftTime(event.time, index, queryMultiplier.value)
  }))
);

const allModules = computed(() => [...filteredLeftModules.value, ...filteredRightModules.value]);

const moduleChartIndex = ref<Record<string, number>>(
  Object.fromEntries([...leftModules, ...rightModules].map((module) => [module.id, 0])) as Record<
    string,
    number
  >
);

function getActiveChart(moduleId: string) {
  const module = allModules.value.find((item) => item.id === moduleId);
  const index = moduleChartIndex.value[moduleId] ?? 0;
  return module?.charts?.[index];
}

function getActivePanel(moduleId: string) {
  const module = allModules.value.find((item) => item.id === moduleId);
  const index = moduleChartIndex.value[moduleId] ?? 0;
  return module && "panels" in module ? module.panels?.[index] : undefined;
}

function getActiveTabIndex(moduleId: string) {
  return moduleChartIndex.value[moduleId] ?? 0;
}

function setActiveTabIndex(moduleId: string, index: number) {
  moduleChartIndex.value[moduleId] = index;
}

function hasPanels(module: DashboardModule): boolean {
  return Boolean(module.panels?.length);
}

function hasCharts(module: DashboardModule): boolean {
  return Boolean(module.charts?.length);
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

function regionLabel(value: string): string {
  return regionOptions.find((item) => item.value === value)?.label ?? "总署";
}
</script>

<template>
  <main class="screen-wrapper">
    <section class="screen">
      <header class="dashboard-header">
        <h1 class="screen-title">
          <span class="screen-title-line" aria-hidden="true" />
          <span class="screen-title-label">智慧动植检业务模块运行总览</span>
          <span class="screen-title-line" aria-hidden="true" />
        </h1>
      </header>

      <section class="query-bar" aria-label="查询条件">
        <div class="query-item">
          <span>查询时间</span>
          <el-select
            v-model="selectedTimeRange"
            effect="dark"
            size="small"
            popper-class="query-popper"
          >
            <el-option
              v-for="option in timeRangeOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <div class="query-item">
          <span>关区</span>
          <el-select
            v-model="selectedRegion"
            effect="dark"
            size="small"
            popper-class="query-popper"
          >
            <el-option
              v-for="option in regionOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
      </section>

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
    </section>
  </main>
</template>
