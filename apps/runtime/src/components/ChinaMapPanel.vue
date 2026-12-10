<script setup lang="ts">
import type { EChartsOption, MapSeriesOption } from "echarts";
import { MapChart } from "echarts/charts";
import {
  TooltipComponent,
  VisualMapComponent
} from "echarts/components";
import { init, registerMap, use, type EChartsType } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import chinaGeoJson from "../mock/china-geojson.json";
import {
  chinaMapMarkPoints,
  chinaMapRegions
} from "../mock/chinaMap";
import { SCREEN_FLEX_SCALE_EVENT } from "../screenflex";

use([MapChart, TooltipComponent, VisualMapComponent, CanvasRenderer]);
registerMap("china-dashboard", chinaGeoJson as Parameters<typeof registerMap>[1]);

const mapEl = ref<HTMLElement | null>(null);
let mapInstance: EChartsType | null = null;
let resizeObserver: ResizeObserver | null = null;

const option = computed<EChartsOption>(() => {
  const series: MapSeriesOption[] = [
    {
      name: "业务量",
      type: "map",
      map: "china-dashboard",
      roam: false,
      layoutCenter: ["50%", "52%"],
      layoutSize: "86%",
      itemStyle: {
        areaColor: "#1e3a8a",
        borderColor: "rgba(147, 197, 253, 0.72)",
        borderWidth: 0.8
      },
      label: {
        show: false,
        color: "#dbeafe",
        fontSize: 10
      },
      emphasis: {
        label: {
          show: true,
          color: "#ffffff",
          fontSize: 12
        },
        itemStyle: {
          areaColor: "#38bdf8",
          borderColor: "#e0f2fe"
        }
      },
      data: chinaMapRegions.map((region) => ({ ...region })),
      markPoint: {
        symbol: "circle",
        symbolSize: 13,
        itemStyle: {
          color: "#f59e0b",
          shadowBlur: 12,
          shadowColor: "rgba(245, 158, 11, 0.72)"
        },
        label: {
          show: true,
          formatter: "{b}",
          color: "#fef3c7",
          fontSize: 10,
          offset: [0, -12]
        },
        data: chinaMapMarkPoints.map((point) => ({
          name: point.name,
          value: point.value,
          coord: [point.coord[0], point.coord[1]]
        }))
      }
    }
  ];

  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      formatter: "{b}: {c}",
      backgroundColor: "rgba(15, 23, 42, 0.9)",
      borderColor: "rgba(56, 189, 248, 0.5)",
      textStyle: {
        color: "#e2e8f0"
      }
    },
    visualMap: {
      min: 0,
      max: 1000,
      left: "4%",
      bottom: "5%",
      text: ["高", "低"],
      calculable: true,
      itemWidth: 10,
      itemHeight: 76,
      textStyle: {
        color: "#e2e8f0",
        fontSize: 10
      },
      inRange: {
        color: ["#1e3a8a", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe"]
      }
    },
    series
  };
});

let resizeFrame = 0;

function resizeMap(): void {
  mapInstance?.resize();
}

function scheduleResize(): void {
  if (resizeFrame) {
    cancelAnimationFrame(resizeFrame);
  }

  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;

      if (!mapEl.value) {
        return;
      }

      if (!mapInstance) {
        if (mapEl.value.clientWidth > 0 && mapEl.value.clientHeight > 0) {
          renderMap();
        }
        return;
      }

      resizeMap();
    });
  });
}

function renderMap(): void {
  if (!mapEl.value) {
    return;
  }

  const width = mapEl.value.clientWidth;
  const height = mapEl.value.clientHeight;

  if (width <= 0 || height <= 0) {
    return;
  }

  mapInstance ??= init(mapEl.value);
  mapInstance.setOption(option.value, true);
  resizeMap();
  scheduleResize();
}

onMounted(() => {
  void nextTick(() => {
    renderMap();
    if (mapEl.value) {
      resizeObserver = new ResizeObserver(() => {
        if (!mapInstance && mapEl.value) {
          renderMap();
          return;
        }

        scheduleResize();
      });
      resizeObserver.observe(mapEl.value);
    }

    window.addEventListener("resize", scheduleResize);
    window.addEventListener(SCREEN_FLEX_SCALE_EVENT, scheduleResize);
  });
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", scheduleResize);
  window.removeEventListener(SCREEN_FLEX_SCALE_EVENT, scheduleResize);
  if (resizeFrame) {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = 0;
  }
  resizeObserver?.disconnect();
  mapInstance?.dispose();
  mapInstance = null;
});
</script>

<template>
  <div ref="mapEl" class="china-map-panel" />
</template>
