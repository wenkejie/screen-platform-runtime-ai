<script setup lang="ts">
import * as echarts from "echarts";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { SCREEN_SCALE_EVENT } from "../utils/screenScale";

const props = defineProps<{
  option: echarts.EChartsOption;
}>();

const el = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;

function resize(): void {
  chart?.resize();
}

function ensureChart(): void {
  if (!el.value) {
    return;
  }
  const { clientWidth, clientHeight } = el.value;
  if (clientWidth <= 0 || clientHeight <= 0) {
    return;
  }
  if (!chart) {
    chart = echarts.init(el.value);
  }
  chart.setOption(props.option, true);
}

onMounted(() => {
  ensureChart();
  window.addEventListener(SCREEN_SCALE_EVENT, resize);
  window.addEventListener("resize", resize);
});

watch(
  () => props.option,
  () => {
    ensureChart();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  window.removeEventListener(SCREEN_SCALE_EVENT, resize);
  window.removeEventListener("resize", resize);
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div ref="el" class="chart-host" />
</template>

<style scoped>
.chart-host {
  width: 100%;
  height: 100%;
  min-height: 0;
  background: transparent;
}
</style>
