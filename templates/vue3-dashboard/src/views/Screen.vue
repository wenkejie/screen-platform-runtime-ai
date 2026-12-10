<script setup lang="ts">
import { computed } from "vue";
import EChartHost from "../components/EChartHost.vue";
import KpiCard from "../components/KpiCard.vue";
import { screenMeta } from "../mock/screen-meta";
import { getMockSeries } from "../mock/data";

const title = computed(() => screenMeta.project.name);

const lineOption = computed(() => {
  const series = getMockSeries("population-mock");
  return {
    backgroundColor: "transparent",
    textStyle: { color: "#fff" },
    grid: { containLabel: true, left: 24, right: 16, top: 40, bottom: 24 },
    xAxis: {
      type: "category" as const,
      data: series.map((row) => row.x),
      axisLabel: { color: "#9cb8d0" }
    },
    yAxis: {
      type: "value" as const,
      axisLabel: { color: "#9cb8d0" },
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.2)" } }
    },
    series: [
      {
        type: "line" as const,
        smooth: true,
        data: series.map((row) => row.y),
        itemStyle: { color: "#00CFFF" }
      }
    ]
  };
});
</script>

<template>
  <div class="screen-root">
    <header class="header">{{ title }}</header>
    <div class="placeholder-grid">
      <KpiCard title="示例指标" value="—" />
      <div class="chart-box">
        <EChartHost :option="lineOption" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen-root {
  width: 100%;
  height: 100%;
  position: relative;
}

.header {
  height: 72px;
  display: grid;
  place-items: center;
  font-size: 28px;
  letter-spacing: 0.08em;
  color: var(--screen-text-primary);
  text-shadow: 0 0 12px rgba(22, 185, 232, 0.45);
}

.placeholder-grid {
  display: grid;
  grid-template-columns: 380px 1fr;
  gap: 16px;
  padding: 16px 24px 24px;
  height: calc(100% - 72px);
  box-sizing: border-box;
}

.chart-box {
  min-height: 0;
  border: 1px solid var(--screen-border);
  border-radius: 4px;
  padding: 8px;
  background: color-mix(in srgb, var(--screen-panel) 80%, transparent);
}
</style>
