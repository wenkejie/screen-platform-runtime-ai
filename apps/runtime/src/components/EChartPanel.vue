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
import { SCREEN_FLEX_SCALE_EVENT } from "../screenflex";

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
  /** 首页侧栏用较细柱宽；分屏默认加粗 */
  readonly compact?: boolean;
}>();

const chartEl = ref<HTMLElement | null>(null);
let chartInstance: EChartsType | null = null;
let resizeObserver: ResizeObserver | null = null;

const palette = [
  "#38bdf8",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#f43f5e",
  "#22d3ee",
  "#a3e635",
  "#fb7185",
  "#818cf8",
  "#34d399",
  "#fbbf24",
  "#c084fc",
  "#38bdf8",
  "#f97316",
  "#2dd4bf"
];
const OTHER_BAND = "其他";

function resolveBarMaxWidth(fallbackCompact: number, fallbackSection: number): number {
  return props.chart.barMaxWidth ?? (props.compact ? fallbackCompact : fallbackSection);
}

function collectStackedBands(chart: ModuleVisualizationChart): string[] {
  const seen = new Set<string>();
  const namedBands: string[] = [];

  const append = (name: string) => {
    if (!name || name === OTHER_BAND || seen.has(name)) {
      return;
    }

    seen.add(name);
    namedBands.push(name);
  };

  for (const name of chart.bands ?? []) {
    append(name);
  }

  for (const item of chart.items) {
    for (const segment of item.segments ?? []) {
      append(segment.name);
    }
  }

  // 其他在柱底；前三项按声明顺序倒序堆叠，第一项在最上方。
  const stackedBands = [...namedBands].reverse();

  if (chart.items.some((item) => getStackedOtherValue(item) > 0)) {
    stackedBands.unshift(OTHER_BAND);
  }

  return stackedBands;
}

function getStackedBandValue(
  item: ModuleVisualizationChart["items"][number],
  band: string
): number {
  if (band === OTHER_BAND) {
    return getStackedOtherValue(item);
  }

  return item.segments?.find((segment) => segment.name === band)?.value ?? 0;
}

function isTopVisibleStackedBand(
  item: ModuleVisualizationChart["items"][number],
  band: string,
  bandNames: readonly string[]
): boolean {
  for (let index = bandNames.length - 1; index >= 0; index -= 1) {
    const currentBand = bandNames[index];
    if (currentBand && getStackedBandValue(item, currentBand) > 0) {
      return currentBand === band;
    }
  }

  return false;
}

function getStackedOtherValue(item: ModuleVisualizationChart["items"][number]): number {
  const existing = item.segments?.find((segment) => segment.name === OTHER_BAND)?.value;
  if (existing && existing > 0) {
    return existing;
  }

  const namedSum = (item.segments ?? [])
    .filter((segment) => segment.name !== OTHER_BAND)
    .reduce((sum, segment) => sum + segment.value, 0);

  return Math.max(0, parseChartValue(item.value) - namedSum);
}

const option = computed<EChartsOption>(() => {
  const names = [...props.chart.items.map((item) => item.name)];

  if (props.chart.mode === "pie") {
    const showLegend = props.chart.showLegend !== false;
    const showLabel = props.chart.showLabel !== false;
    const legendRight = props.chart.legendPosition !== "left";
    const isDonut = props.chart.pieStyle !== "solid";
    const center = showLegend ? (legendRight ? ["58%", "53%"] : ["66%", "53%"]) : ["50%", "50%"];
    const series: PieSeriesOption[] = [
      {
        name: props.chart.yLabel,
        type: "pie",
        radius: isDonut ? (showLabel ? ["42%", "68%"] : ["46%", "72%"]) : ["0%", "68%"],
        center,
        avoidLabelOverlap: true,
        itemStyle: {
          borderColor: "rgba(15, 23, 42, 0.95)",
          borderWidth: 2
        },
        label: showLabel
          ? {
              color: "#cbd5e1",
              fontSize: 10,
              formatter: "{b}\n{d}%"
            }
          : {
              show: false
            },
        labelLine: {
          show: showLabel,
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
      color: props.chart.colors ? [...props.chart.colors] : palette,
      animationDuration: 450,
      tooltip: createPieTooltipOption(),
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

  if (props.chart.mode === "stacked-bar") {
    const bandNames = collectStackedBands(props.chart);

    if (bandNames.length > 0) {
      const series: BarSeriesOption[] = bandNames.map((band) => {
        const isOtherBand = band === OTHER_BAND;
        const namedIndex = bandNames.filter((name) => name !== OTHER_BAND).indexOf(band);
        const color = isOtherBand
          ? "#64748b"
          : (palette[Math.max(namedIndex, 0) % palette.length] ?? "#38bdf8");

        return {
          name: band,
          type: "bar",
          stack: "company",
          barMaxWidth: resolveBarMaxWidth(18, 36),
          barCategoryGap: props.compact ? "36%" : "28%",
          itemStyle: {
            color
          },
          label: {
            show: true,
            position: "inside",
            color: "#e2e8f0",
            fontSize: 9,
            formatter: (params) => {
              const value = Number(params.value);
              return value > 0 ? String(value) : "";
            }
          },
          data: props.chart.items.map((item) => {
            const value = getStackedBandValue(item, band);

            if (!isTopVisibleStackedBand(item, band, bandNames)) {
              return value;
            }

            return {
              value,
              itemStyle: {
                borderRadius: [4, 4, 0, 0]
              }
            };
          })
        };
      });

      series.push({
        name: "__stack_total__",
        type: "bar",
        stack: "company",
        silent: true,
        tooltip: {
          show: false
        },
        itemStyle: {
          color: "transparent",
          borderWidth: 0
        },
        label: {
          show: true,
          position: "top",
          color: "#e2e8f0",
          fontSize: 10,
          formatter: (params) => {
            const item = props.chart.items[params.dataIndex];
            return item ? String(parseChartValue(item.value)) : "";
          }
        },
        data: props.chart.items.map(() => 0)
      });

      return createBaseOption(names, series, false);
    }
  }

  if (props.chart.mode === "bar-line") {
    const barSeries: BarSeriesOption = {
      name: props.chart.yLabel,
      type: "bar",
      barMaxWidth: resolveBarMaxWidth(22, 48),
      barCategoryGap: props.compact ? "36%" : "28%",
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

    const lineSeriesName =
      props.chart.lineSeriesName ??
      props.chart.items.find((item) => item.segments?.[0]?.name)?.segments?.[0]?.name;
    const hasLineSeries = props.chart.items.some((item) => item.segments?.[0] !== undefined);

    const lineSeries: LineSeriesOption | undefined = hasLineSeries
      ? {
          name: lineSeriesName ?? "所有国家的总量",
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
          data: props.chart.items.map(
            (item) => item.segments?.[0]?.value ?? parseChartValue(item.value)
          )
        }
      : undefined;

    return {
      backgroundColor: "transparent",
      color: palette,
      animationDuration: 450,
      grid: {
        top: 42,
        right: 16,
        bottom: 28,
        left: 12,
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
        axisLabel: {
          show: true,
          color: "#cbd5e1",
          fontSize: 10,
          interval: 0,
          hideOverlap: false,
          margin: 10,
          rotate: names.some((name) => name.length > 4) ? 25 : 0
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
      series: (lineSeries ? [barSeries, lineSeries] : [barSeries]) as SeriesOption[]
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

  const fontSize = props.chart.fontSize ?? 10;
  const series: BarSeriesOption[] = [
    {
      name: props.chart.yLabel,
      type: "bar",
      barMaxWidth: resolveBarMaxWidth(22, 48),
      barCategoryGap: props.compact ? "36%" : "28%",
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
        fontSize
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
  const fontSize = props.chart.fontSize ?? 10;

  return {
    backgroundColor: "transparent",
    color: palette,
    animationDuration: 450,
    grid: {
      top: showLegend ? 34 : Math.max(22, fontSize + 10),
      right: 12,
      bottom: 10,
      left: 38,
      containLabel: true
    },
    legend: {
      show: showLegend,
      type: "plain",
      top: 0,
      right: 0,
      width: "92%",
      itemWidth: 8,
      itemHeight: 8,
      textStyle: {
        color: "#94a3b8",
        fontSize
      }
    },
    tooltip: createTooltipOption(),
    xAxis: {
      type: "category",
      name: props.chart.xLabel,
      nameGap: 18,
      nameTextStyle: {
        color: "#94a3b8",
        fontSize
      },
      axisLabel: {
        color: "#cbd5e1",
        fontSize,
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
        fontSize,
        margin: 10
      }
    },
    series: [...series]
  };
}

function createTooltipOption(): NonNullable<EChartsOption["tooltip"]> {
  return {
    trigger: props.chart.mode === "pie" ? "item" : "axis",
    appendToBody: true,
    confine: false,
    extraCssText: "z-index: 40; pointer-events: none; max-width: 240px; white-space: nowrap;",
    axisPointer: {
      type: "shadow"
    },
    backgroundColor: "rgba(15, 23, 42, 0.94)",
    borderColor: "rgba(56, 189, 248, 0.35)",
    textStyle: {
      color: "#e2e8f0"
    },
    ...(props.chart.mode === "stacked-bar"
      ? {
          position: (
            point: [number, number],
            _params: unknown,
            _dom: unknown,
            _rect: unknown,
            size: { contentSize: [number, number]; viewSize: [number, number] }
          ) => {
            const [mouseX, mouseY] = point;
            const [contentWidth, contentHeight] = size.contentSize;
            const [viewWidth, viewHeight] = size.viewSize;
            const gap = 12;
            const x =
              mouseX + gap + contentWidth > viewWidth
                ? Math.max(8, mouseX - contentWidth - gap)
                : mouseX + gap;
            const y = Math.min(
              Math.max(8, mouseY - contentHeight / 2),
              Math.max(8, viewHeight - contentHeight - 8)
            );

            return [x, y];
          },
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [params];
            const first = list[0] as { axisValueLabel?: string; axisValue?: string };
            const title = String(first?.axisValueLabel ?? first?.axisValue ?? "");
            const rows = list
              .filter((item) => {
                const point = item as { value?: unknown; seriesName?: string };
                return Number(point.value) > 0 && point.seriesName !== "__stack_total__";
              })
              .map((item) => item as {
                marker?: string;
                seriesName?: string;
                value?: number | string;
                dataIndex?: number;
                seriesIndex?: number;
              })
              .sort((left, right) => (right.seriesIndex ?? 0) - (left.seriesIndex ?? 0));

            if (rows.length === 0) {
              return `${title}<br/>暂无数据`;
            }

            const dataIndex = rows[0]?.dataIndex ?? 0;
            const total = parseChartValue(props.chart.items[dataIndex]?.value ?? "0");

            return [
              title,
              ...rows.map((item) => `${item.marker ?? ""}${item.seriesName} ${formatTooltipValue(item.value)}`),
              `总数 ${formatTooltipValue(total)}`
            ].join("<br/>");
          }
        }
      : {})
  };
}

function createPieTooltipOption(): NonNullable<EChartsOption["tooltip"]> {
  return {
    ...createTooltipOption(),
    formatter: (params) => {
      const item = Array.isArray(params) ? params[0] : params;
      const pieParams = item as PieTooltipParams;

      return `${String(pieParams.name)}<br/>${props.chart.yLabel}：${formatTooltipValue(pieParams.value)}<br/>占比：${formatTooltipValue(pieParams.percent)}%`;
    }
  };
}

interface PieTooltipParams {
  readonly name: string;
  readonly value: number | string;
  readonly percent: number;
}

function formatTooltipValue(value: unknown): string {
  if (typeof value === "number") {
    return new Intl.NumberFormat("zh-CN", {
      maximumFractionDigits: 2
    }).format(value);
  }

  if (typeof value === "string") {
    return value;
  }

  return "";
}

function parseChartValue(value: string): number {
  const normalized = value.replace(/,/g, "").replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

let resizeFrame = 0;

function resizeChart(): void {
  chartInstance?.resize();
}

/** 布局/CSS scale 尚未稳定时，ECharts 易画出空白画布，悬停才刷新；延后补一次 resize。 */
function scheduleResize(): void {
  if (resizeFrame) {
    cancelAnimationFrame(resizeFrame);
  }

  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;

      if (!chartEl.value) {
        return;
      }

      if (!chartInstance) {
        if (chartEl.value.clientWidth > 0 && chartEl.value.clientHeight > 0) {
          renderChart();
        }
        return;
      }

      resizeChart();
    });
  });
}

function renderChart(): void {
  if (!chartEl.value) {
    return;
  }

  const width = chartEl.value.clientWidth;
  const height = chartEl.value.clientHeight;

  // 容器尚未完成布局时先不 init，避免生成 0×0 画布后一直空白；等 ResizeObserver / resize 事件再试
  if (width <= 0 || height <= 0) {
    return;
  }

  chartInstance ??= init(chartEl.value);
  chartInstance.setOption(option.value, true);
  resizeChart();
  scheduleResize();
}

onMounted(() => {
  void nextTick(() => {
    renderChart();
    if (chartEl.value) {
      resizeObserver = new ResizeObserver(() => {
        if (!chartInstance && chartEl.value) {
          renderChart();
          return;
        }

        scheduleResize();
      });
      resizeObserver.observe(chartEl.value);
    }

    window.addEventListener("resize", scheduleResize);
    window.addEventListener(SCREEN_FLEX_SCALE_EVENT, scheduleResize);
  });
});

watch(option, () => {
  void nextTick(renderChart);
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", scheduleResize);
  window.removeEventListener(SCREEN_FLEX_SCALE_EVENT, scheduleResize);
  if (resizeFrame) {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = 0;
  }
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<template>
  <div ref="chartEl" class="echart-panel" />
</template>
