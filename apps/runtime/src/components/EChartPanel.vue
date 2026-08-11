<script setup lang="ts">
import type {
  BarSeriesOption,
  EChartsOption,
  LineSeriesOption,
  PieSeriesOption,
  SeriesOption
} from "echarts";
import { BarChart, LineChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent
} from "echarts/components";
import { init, use, type EChartsType } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { ModuleVisualizationChart } from "../mock/home";

use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer
]);

const props = defineProps<{
  readonly chart: ModuleVisualizationChart;
}>();

const chartEl = ref<HTMLElement | null>(null);
let chartInstance: EChartsType | null = null;
let resizeObserver: ResizeObserver | null = null;

const palette = ["#38bdf8", "#10b981", "#8b5cf6", "#f59e0b"];

const option = computed<EChartsOption>(() => {
  const names = [...props.chart.items.map((item) => item.name)];

  if (props.chart.mode === "pie") {
    const showLegend = props.chart.showLegend !== false;
    const legendRight = props.chart.legendPosition !== "left";
    const isDonut = props.chart.pieStyle !== "solid";
    const center = showLegend ? (legendRight ? ["58%", "53%"] : ["66%", "53%"]) : ["50%", "53%"];
    const series: PieSeriesOption[] = [
      {
        name: props.chart.yLabel,
        type: "pie",
        radius: isDonut ? ["42%", "68%"] : ["0%", "68%"],
        center,
        avoidLabelOverlap: true,
        itemStyle: {
          borderColor: "rgba(15, 23, 42, 0.95)",
          borderWidth: 2
        },
        label: {
          color: "#cbd5e1",
          fontSize: 10,
          formatter: "{b}\n{c}"
        },
        labelLine: {
          length: 8,
          length2: 6,
          lineStyle: {
            color: "rgba(148, 163, 184, 0.5)"
          }
        },
        data: props.chart.items.map((item) => ({
          name: item.name,
          value: parseChartValue(item.value)
        }))
      }
    ];

    return {
      backgroundColor: "transparent",
      color: palette,
      animationDuration: 450,
      tooltip: createTooltipOption(),
      legend: {
        show: showLegend,
        type: "scroll",
        orient: "vertical",
        ...(legendRight ? { right: 0 } : { left: 0 }),
        top: 0,
        bottom: 0,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: {
          color: "#94a3b8",
          fontSize: 10
        }
      },
      series
    };
  }

  if (props.chart.mode === "stacked-bar" && props.chart.bands) {
    const bandNames = [...props.chart.bands];
    const series: BarSeriesOption[] = bandNames.map((band, index) => {
      const color = palette[index % palette.length] ?? "#38bdf8";
      const isLastBand = index === bandNames.length - 1;

      return {
        name: band,
        type: "bar",
        stack: "company",
        barMaxWidth: 18,
        itemStyle: {
          color,
          ...(isLastBand ? { borderRadius: [4, 4, 0, 0] } : {})
        },
        label: {
          show: true,
          position: "inside",
          color: "#e2e8f0",
          fontSize: 9,
          formatter: "{c}"
        },
        data: props.chart.items.map((item) => {
          return item.segments?.find((segment) => segment.name === band)?.value ?? 0;
        })
      };
    });

    return createBaseOption(names, series, true);
  }

  if (props.chart.mode === "bar-line") {
    const barSeries: BarSeriesOption = {
      name: props.chart.yLabel,
      type: "bar",
      barMaxWidth: 22,
      itemStyle: {
        color: {
          type: "linear",
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: "#38bdf8" },
            { offset: 1, color: "#0f766e" }
          ]
        },
        borderRadius: [5, 5, 0, 0]
      },
      label: {
        show: true,
        position: "top",
        color: "#e2e8f0",
        fontSize: 10
      },
      data: props.chart.items.map((item) => parseChartValue(item.value))
    };

    const lineSeries: LineSeriesOption = {
      name: "所有国家的总量",
      type: "line",
      smooth: true,
      symbol: "circle",
      symbolSize: 6,
      lineStyle: {
        width: 2,
        color: "#f59e0b"
      },
      itemStyle: {
        color: "#f59e0b"
      },
      label: {
        show: true,
        position: "top",
        color: "#e2e8f0",
        fontSize: 10
      },
      data: props.chart.items.map((item) => parseChartValue(item.value) + 10)
    };

    return {
      backgroundColor: "transparent",
      color: palette,
      animationDuration: 450,
      grid: {
        top: 42,
        right: 12,
        bottom: 14,
        left: 38,
        containLabel: true
      },
      legend: {
        show: true,
        top: 0,
        right: 0,
        itemWidth: 8,
        itemHeight: 8,
        textStyle: {
          color: "#94a3b8",
          fontSize: 10
        }
      },
      tooltip: createTooltipOption(),
      xAxis: {
        type: "category",
        name: props.chart.xLabel,
        nameGap: 18,
        nameTextStyle: {
          color: "#94a3b8",
          fontSize: 10
        },
        axisLabel: {
          color: "#cbd5e1",
          fontSize: 10,
          interval: 0,
          margin: 8
        },
        axisLine: {
          lineStyle: {
            color: "rgba(56, 189, 248, 0.38)"
          }
        },
        axisTick: {
          show: false
        },
        data: [...names]
      },
      yAxis: {
        type: "value",
        splitLine: {
          lineStyle: {
            color: "rgba(148, 163, 184, 0.12)"
          }
        },
        axisLabel: {
          color: "#94a3b8",
          fontSize: 10,
          margin: 10
        }
      },
      series: [barSeries, lineSeries] as SeriesOption[]
    };
  }

  if (props.chart.mode === "line") {
    const series: LineSeriesOption[] = [
      {
        name: props.chart.yLabel,
        type: "line",
        smooth: true,
        symbol: "circle",
        symbolSize: 6,
        lineStyle: {
          width: 2,
          color: "#38bdf8"
        },
        itemStyle: {
          color: "#38bdf8",
          borderColor: "#e0f2fe",
          borderWidth: 1
        },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "rgba(56, 189, 248, 0.28)" },
              { offset: 1, color: "rgba(56, 189, 248, 0.02)" }
            ]
          }
        },
        label: {
          show: true,
          position: "top",
          color: "#e2e8f0",
          fontSize: 10
        },
        data: props.chart.items.map((item) => parseChartValue(item.value))
      }
    ];

    return createBaseOption(names, series, false);
  }

  const series: BarSeriesOption[] = [
    {
      name: props.chart.yLabel,
      type: "bar",
      barMaxWidth: 22,
      itemStyle: {
        color: {
          type: "linear",
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: "#38bdf8" },
            { offset: 1, color: "#0f766e" }
          ]
        },
        borderRadius: [5, 5, 0, 0]
      },
      label: {
        show: true,
        position: "top",
        color: "#e2e8f0",
        fontSize: 10
      },
      data: props.chart.items.map((item) => parseChartValue(item.value))
    }
  ];

  return createBaseOption(names, series, false);
});

function createBaseOption(
  names: readonly string[],
  series: readonly BarSeriesOption[] | readonly LineSeriesOption[],
  showLegend: boolean
): EChartsOption {
  return {
    backgroundColor: "transparent",
    color: palette,
    animationDuration: 450,
    grid: {
      top: showLegend ? 34 : 22,
      right: 12,
      bottom: 10,
      left: 38,
      containLabel: true
    },
    legend: {
      show: showLegend,
      top: 0,
      right: 0,
      itemWidth: 8,
      itemHeight: 8,
      textStyle: {
        color: "#94a3b8",
        fontSize: 10
      }
    },
    tooltip: createTooltipOption(),
    xAxis: {
      type: "category",
      name: props.chart.xLabel,
      nameGap: 18,
      nameTextStyle: {
        color: "#94a3b8",
        fontSize: 10
      },
      axisLabel: {
        color: "#cbd5e1",
        fontSize: 10,
        interval: 0,
        margin: 8
      },
      axisLine: {
        lineStyle: {
          color: "rgba(56, 189, 248, 0.38)"
        }
      },
      axisTick: {
        show: false
      },
      data: [...names]
    },
    yAxis: {
      type: "value",
      splitLine: {
        lineStyle: {
          color: "rgba(148, 163, 184, 0.12)"
        }
      },
      axisLabel: {
        color: "#94a3b8",
        fontSize: 10,
        margin: 10
      }
    },
    series: [...series]
  };
}

function createTooltipOption(): NonNullable<EChartsOption["tooltip"]> {
  return {
    trigger: props.chart.mode === "pie" ? "item" : "axis",
    axisPointer: {
      type: "shadow"
    },
    backgroundColor: "rgba(15, 23, 42, 0.94)",
    borderColor: "rgba(56, 189, 248, 0.35)",
    textStyle: {
      color: "#e2e8f0"
    }
  };
}

function parseChartValue(value: string): number {
  const normalized = value.replace(/,/g, "").replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function renderChart(): void {
  if (!chartEl.value) {
    return;
  }

  chartInstance ??= init(chartEl.value);
  chartInstance.setOption(option.value, true);
}

onMounted(() => {
  void nextTick(() => {
    renderChart();
    if (chartEl.value) {
      resizeObserver = new ResizeObserver(() => chartInstance?.resize());
      resizeObserver.observe(chartEl.value);
    }
  });
});

watch(option, () => {
  void nextTick(renderChart);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<template>
  <div ref="chartEl" class="echart-panel" />
</template>
