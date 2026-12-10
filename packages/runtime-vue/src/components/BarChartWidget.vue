<script setup lang="ts">
import type { EChartsCoreOption, EChartsType } from "echarts/core";
import { BarChart, LineChart, PieChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { ChartCartesianWidgetConfig } from "@screen-platform/protocol";
import { buildChartOption } from "@screen-platform/chart-engine";
import { useEchartsHost } from "../use-echarts-host";

use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

const props = defineProps<{
  widget: ChartCartesianWidgetConfig;
  sourceData: unknown;
  tokens: Readonly<Record<string, string>>;
}>();

const chartElement = ref<HTMLElement | null>(null);
let chart: EChartsType | null = null;

const built = computed(() => buildChartOption(props.widget.props, props.sourceData, props.tokens));

const useCssFrame = computed(() => {
  const image = props.tokens["image.panel.chart"] ?? props.tokens["image.panel.frame"];
  return image === undefined || image === "";
});

const panelStyle = computed(() => {
  const image = props.tokens["image.panel.chart"] ?? props.tokens["image.panel.frame"];
  if (image === undefined || image === "") {
    return {};
  }
  return {
    backgroundImage: `url(${image})`,
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
    backgroundColor: "transparent",
    border: "none"
  };
});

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
  <section class="panel" :class="{ 'sp-panel': useCssFrame }" :style="panelStyle">
    <header v-if="widget.props.title" class="sp-panel-title">{{ widget.props.title }}</header>
    <p v-if="!built.ok" class="state">{{ built.message }}</p>
    <div v-show="built.ok" ref="chartElement" class="chart"></div>
  </section>
</template>

<style src="../panel-frame.css"></style>
<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}

.panel:not(.sp-panel) {
  border: none;
  background: transparent;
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
