const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;

let styleInjected = false;
let scaling = false;

function ensureDesignStyle(): void {
  if (styleInjected || typeof document === "undefined") {
    return;
  }

  const style = document.createElement("style");
  style.setAttribute("data-screenflex", "true");
  style.textContent = `
html {
  width: 100%;
  height: 100%;
  margin: 0;
  overflow: hidden;
  background: #02091f;
}

body {
  width: ${DESIGN_WIDTH}px !important;
  height: ${DESIGN_HEIGHT}px !important;
  margin: 0 !important;
  overflow: hidden !important;
  transform-origin: left top;
}

#app {
  width: ${DESIGN_WIDTH}px;
  height: ${DESIGN_HEIGHT}px;
  margin: 0;
  overflow: hidden;
}
`;
  document.documentElement.firstElementChild?.appendChild(style);
  styleInjected = true;
}

/** 大屏缩放完成后通知图表重算；勿派发原生 resize，否则会与 refreshScale 监听形成死循环。 */
export const SCREEN_FLEX_SCALE_EVENT = "screen-platform:scale";

function applyScale(widthRatio: number, heightRatio: number): void {
  document.body.style.transform = `scale(${widthRatio}, ${heightRatio})`;
  document.body.style.transformOrigin = "left top";
  document.documentElement.style.setProperty("--screen-scale-x", String(widthRatio));
  document.documentElement.style.setProperty("--screen-scale-y", String(heightRatio));
  window.dispatchEvent(new Event(SCREEN_FLEX_SCALE_EVENT));
}

function refreshScale(): void {
  if (typeof document === "undefined" || scaling) {
    return;
  }

  scaling = true;

  try {
    ensureDesignStyle();

    const docWidth = document.documentElement.clientWidth;
    const docHeight = document.documentElement.clientHeight;
    const widthRatio = docWidth / DESIGN_WIDTH;
    const heightRatio = docHeight / DESIGN_HEIGHT;

    applyScale(widthRatio, heightRatio);

    // 应对浏览器全屏切换前后窗口因短暂滚动条问题出现未占满情况
    window.setTimeout(() => {
      const lateWidth = document.documentElement.clientWidth;
      const lateHeight = document.documentElement.clientHeight;

      if (lateWidth === docWidth && lateHeight === docHeight) {
        scaling = false;
        return;
      }

      try {
        applyScale(lateWidth / DESIGN_WIDTH, lateHeight / DESIGN_HEIGHT);
      } finally {
        scaling = false;
      }
    }, 0);
  } catch (error) {
    scaling = false;
    throw error;
  }
}

/**
 * 大屏整体缩放：按 1920×1080 设计稿固定布局，随视口等比拉伸，避免分辨率变化导致重叠。
 */
export function initScreenFlex(): void {
  if (typeof window === "undefined") {
    return;
  }

  refreshScale();

  window.addEventListener(
    "pageshow",
    (event) => {
      if (event.persisted) {
        refreshScale();
      }
    },
    false
  );

  window.addEventListener("resize", refreshScale, false);
}

export const screenFlexDesignSize = {
  width: DESIGN_WIDTH,
  height: DESIGN_HEIGHT
} as const;
