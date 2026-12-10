/** Design canvas scale event — charts should resize without dispatching window resize. */
export const SCREEN_SCALE_EVENT = "screen-platform:scale";

const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;

export function initScreenScale(): void {
  const apply = (): void => {
    const wrapper = document.querySelector(".screen-wrapper") as HTMLElement | null;
    const screen = document.querySelector(".screen") as HTMLElement | null;
    if (!wrapper || !screen) {
      return;
    }
    const sx = window.innerWidth / DESIGN_WIDTH;
    const sy = window.innerHeight / DESIGN_HEIGHT;
    screen.style.transform = `scale(${sx}, ${sy})`;
    screen.style.transformOrigin = "left top";
    window.dispatchEvent(new CustomEvent(SCREEN_SCALE_EVENT, { detail: { sx, sy } }));
  };

  window.addEventListener("resize", apply);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply);
  } else {
    apply();
  }
}
