<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type {
  ChartCartesianWidgetConfig,
  ChartMapWidgetConfig,
  ScreenConfig,
  WidgetInstanceConfig
} from "@screen-platform/protocol";
import { resolveStaticScreenData } from "@screen-platform/datasource-engine";
import { notifyScreenScaleAfterPaint } from "../use-echarts-host";
import BarChartWidget from "./BarChartWidget.vue";
import KpiWidget from "./KpiWidget.vue";
import MapChartWidget from "./MapChartWidget.vue";
import TableWidget from "./TableWidget.vue";
import TextWidget from "./TextWidget.vue";

const props = defineProps<{
  config: ScreenConfig;
  selectable?: boolean;
  selectedId?: string;
}>();

const emit = defineEmits<{
  select: [widgetId: string];
}>();

const stageElement = ref<HTMLElement | null>(null);
const stageSize = ref({ width: 0, height: 0 });
let observer: ResizeObserver | null = null;

onMounted(() => {
  const stage = stageElement.value;
  if (stage === null) {
    return;
  }

  observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry === undefined) {
      return;
    }
    stageSize.value = {
      width: entry.contentRect.width,
      height: entry.contentRect.height
    };
  });
  observer.observe(stage);
});

onBeforeUnmount(() => {
  observer?.disconnect();
});

const tokens = computed(() => props.config.theme.tokens ?? {});
const dataBySource = computed(() => resolveStaticScreenData(props.config));
const widgets = computed(() =>
  [...props.config.widgets].sort((left, right) => left.layout.zIndex - right.layout.zIndex)
);

const placement = computed(() =>
  resolvePlacement(props.config.viewport, stageSize.value.width, stageSize.value.height)
);

const canvasStyle = computed(() => {
  const background = props.config.viewport.background;
  const color = background?.color ?? tokens.value["color.background"] ?? "#02091f";
  const image = background?.image ?? tokens.value["image.background"];
  const style: Record<string, string> = {
    width: `${props.config.viewport.width}px`,
    height: `${props.config.viewport.height}px`,
    backgroundColor: color,
    color: tokens.value["color.text"] ?? "#eaf6ff",
    transform: `translate(${placement.value.x}px, ${placement.value.y}px) scale(${placement.value.scaleX}, ${placement.value.scaleY})`
  };
  if (image !== undefined && image !== "") {
    // 仅空框/装饰底；内容标题禁止做进整图背景（runtime 基准）
    style.backgroundImage = `url(${image})`;
    style.backgroundSize = "100% 100%";
    style.backgroundRepeat = "no-repeat";
    style.backgroundPosition = "center top";
  }
  return style;
});

watch(
  () => [placement.value.scaleX, placement.value.scaleY, placement.value.x, placement.value.y],
  () => {
    notifyScreenScaleAfterPaint();
  }
);

function layoutStyle(layout: WidgetInstanceConfig["layout"]): Record<string, string> {
  return {
    left: `${layout.x}px`,
    top: `${layout.y}px`,
    width: `${layout.width}px`,
    height: `${layout.height}px`,
    zIndex: String(layout.zIndex)
  };
}

function isCartesianChartWidget(widget: WidgetInstanceConfig): widget is ChartCartesianWidgetConfig {
  return widget.type === "chart.bar" || widget.type === "chart.line" || widget.type === "chart.pie";
}

function isMapChartWidget(widget: WidgetInstanceConfig): widget is ChartMapWidgetConfig {
  return widget.type === "chart.map";
}

function onSelect(widgetId: string): void {
  if (props.selectable !== true) {
    return;
  }
  emit("select", widgetId);
}

function sourceData(widget: WidgetInstanceConfig): unknown {
  if (widget.type === "builtin.text") {
    return undefined;
  }
  return dataBySource.value[widget.dataSourceRef];
}

/**
 * 对齐 apps/runtime screenflex：
 * - stretch：非等比铺满（与 screenflex 一致）
 * - fill：等比裁切铺满
 * - fit：等比完整可见（默认编辑预览）
 */
function resolvePlacement(
  viewport: ScreenConfig["viewport"],
  stageWidth: number,
  stageHeight: number
): { x: number; y: number; scaleX: number; scaleY: number } {
  if (stageWidth === 0 || stageHeight === 0 || viewport.scaleMode === "none") {
    return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  }

  const scaleX = stageWidth / viewport.width;
  const scaleY = stageHeight / viewport.height;
  if (viewport.scaleMode === "stretch") {
    return { x: 0, y: 0, scaleX, scaleY };
  }

  const scale = viewport.scaleMode === "fill" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  return {
    x: (stageWidth - viewport.width * scale) / 2,
    y: (stageHeight - viewport.height * scale) / 2,
    scaleX: scale,
    scaleY: scale
  };
}
</script>

<template>
  <div ref="stageElement" class="stage">
    <div class="canvas" :style="canvasStyle">
      <div
        v-for="widget in widgets"
        :key="`${widget.id}:${widget.type}`"
        class="widget"
        :class="{ selectable, selected: selectedId === widget.id }"
        :style="layoutStyle(widget.layout)"
        :data-widget-id="widget.id"
        :role="selectable ? 'button' : undefined"
        :tabindex="selectable ? 0 : undefined"
        :aria-label="selectable ? widget.name ?? widget.id : undefined"
        @click="onSelect(widget.id)"
      >
        <TextWidget v-if="widget.type === 'builtin.text'" :widget="widget" />
        <KpiWidget
          v-else-if="widget.type === 'metric.kpi'"
          :widget="widget"
          :source-data="sourceData(widget)"
          :tokens="tokens"
        />
        <BarChartWidget
          v-else-if="isCartesianChartWidget(widget)"
          :widget="widget"
          :source-data="sourceData(widget)"
          :tokens="tokens"
        />
        <MapChartWidget
          v-else-if="isMapChartWidget(widget)"
          :widget="widget"
          :source-data="sourceData(widget)"
          :tokens="tokens"
        />
        <TableWidget
          v-else-if="widget.type === 'table.basic'"
          :widget="widget"
          :source-data="sourceData(widget)"
          :tokens="tokens"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 24%, rgba(0, 120, 255, 0.18), transparent 34%),
    radial-gradient(circle at 18% 58%, rgba(0, 221, 255, 0.06), transparent 30%),
    #02091f;
}

.canvas {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    "Microsoft YaHei", sans-serif;
}

.widget {
  position: absolute;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.widget.selectable {
  cursor: pointer;
}

.widget.selected {
  outline: 2px solid #38bdf8;
  outline-offset: -2px;
  z-index: 9999;
}
</style>
