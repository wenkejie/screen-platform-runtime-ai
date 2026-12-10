import { onBeforeUnmount, onMounted, type Ref } from "vue";
import type { EChartsType } from "echarts/core";
import { dispatchScreenScale, SCREEN_SCALE_EVENT, scheduleChartResize } from "./screen-scale";

interface UseEchartsHostOptions {
  readonly element: Ref<HTMLElement | null>;
  readonly render: () => void;
  readonly getChart: () => EChartsType | null;
}

/**
 * 图表宿主：0×0 不 init；ResizeObserver + SCREEN_SCALE_EVENT 触发 resize。
 */
export function useEchartsHost(options: UseEchartsHostOptions): void {
  let observer: ResizeObserver | null = null;
  let cancelScheduled: (() => void) | null = null;

  function safeResize(): void {
    const el = options.element.value;
    const chart = options.getChart();
    if (el === null) {
      return;
    }
    if (el.clientWidth <= 0 || el.clientHeight <= 0) {
      return;
    }
    if (chart === null) {
      options.render();
      return;
    }
    chart.resize();
  }

  function onScale(): void {
    cancelScheduled?.();
    cancelScheduled = scheduleChartResize(safeResize);
  }

  onMounted(() => {
    options.render();
    const el = options.element.value;
    if (el !== null) {
      observer = new ResizeObserver(() => {
        onScale();
      });
      observer.observe(el);
    }
    window.addEventListener(SCREEN_SCALE_EVENT, onScale);
    // 首帧后再补一次，覆盖父级 transform scale 尚未生效的情况
    onScale();
  });

  onBeforeUnmount(() => {
    window.removeEventListener(SCREEN_SCALE_EVENT, onScale);
    cancelScheduled?.();
    cancelScheduled = null;
    observer?.disconnect();
    observer = null;
  });
}

export function notifyScreenScaleAfterPaint(): void {
  scheduleChartResize(() => {
    dispatchScreenScale();
  });
}
