<script setup lang="ts">
import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { MapChart } from "echarts/charts";
import { TooltipComponent, VisualMapComponent } from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { ChartMapWidgetConfig } from "@screen-platform/protocol";
import { buildMapChartOption } from "@screen-platform/chart-engine";
import { ensureBuiltinMapsRegistered } from "../maps/register-builtin-maps";
import { useEchartsHost } from "../use-echarts-host";

use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer]);
ensureBuiltinMapsRegistered();

const props = defineProps<{
  widget: ChartMapWidgetConfig;
  sourceData: unknown;
  tokens: Readonly<Record<string, string>>;
}>();

const chartElement = ref<HTMLElement | null>(null);
let chart: EChartsType | null = null;

const built = computed(() => buildMapChartOption(props.widget.props, props.sourceData, props.tokens));

function renderChart(): void {
  const result = built.value;
  if (!result.ok) {
    chart?.dispose();
    chart = null;
    return;
  }

  const element = chartElement.value;
  if (element === null) {
    return;
  }
  if (element.clientWidth <= 0 || element.clientHeight <= 0) {
    return;
  }

  chart ??= init(element);
  chart.setOption(result.option as unknown as EChartsCoreOption, true);
  chart.resize();
}

useEchartsHost({
  element: chartElement,
  render: renderChart,
  getChart: () => chart
});

watch(built, () => {
  renderChart();
});

watch(
  () => props.widget.id,
  () => {
    chart?.dispose();
    chart = null;
    renderChart();
  }
);

onBeforeUnmount(() => {
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <section class="map-panel">
    <div class="map-grid" aria-hidden="true" />
    <header v-if="widget.props.title" class="map-title">{{ widget.props.title }}</header>
    <p v-if="!built.ok" class="state">{{ built.message }}</p>
    <div v-show="built.ok" ref="chartElement" class="chart"></div>
  </section>
</template>

<style scoped>
.map-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: 0;
  border: 1px solid rgba(25, 139, 255, 0.28);
  background: rgba(2, 10, 32, 0.35);
}

/* 对齐 runtime 地图网格底 */
.map-grid {
  position: absolute;
  inset: 0;
  opacity: 0.35;
  pointer-events: none;
  background:
    linear-gradient(rgba(56, 189, 248, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.1) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: radial-gradient(circle at center, black 0%, transparent 78%);
}

.map-title {
  position: relative;
  z-index: 1;
  margin: 10px 14px 0;
  color: #19d9ff;
  font-size: clamp(13px, 0.9vw, 16px);
  font-weight: 700;
  text-align: left;
  text-shadow: 0 0 9px rgba(0, 195, 255, 0.34);
}

.chart {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  width: 100%;
}

.state {
  margin: 8px 12px;
  color: #fca5a5;
  font-size: 13px;
}
</style>
