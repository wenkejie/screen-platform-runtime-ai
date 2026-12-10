/**
 * 与 apps/runtime screenflex 对齐：画布 scale 完成后通知图表重算。
 * 勿在监听里再派发原生 resize，避免与舞台 ResizeObserver 形成死循环。
 */
export const SCREEN_SCALE_EVENT = "screen-platform:scale";

export function dispatchScreenScale(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(SCREEN_SCALE_EVENT));
}

/** 布局/CSS scale 未稳定时延后 resize，避免 0×0 空白画布。 */
export function scheduleChartResize(resize: () => void): () => void {
  let frame = 0;
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      frame = 0;
      resize();
    });
  });
  return () => {
    if (frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
