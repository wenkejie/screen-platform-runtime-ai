# 画布与缩放（跨项目）

## 目标

大屏设计稿尺寸固定，运行时铺满任意视口，模块不因 `%`/`vw` 拼凑而重叠或留白失控。

## 推荐模式（screenflex 语义）

1. 设计尺寸常量：如 `DESIGN_WIDTH = 1920`，`DESIGN_HEIGHT = 1080`。
2. 外层舞台占满视口；内层画布固定为设计像素。
3. 缩放示例：

```ts
const scaleX = viewportWidth / DESIGN_WIDTH;
const scaleY = viewportHeight / DESIGN_HEIGHT;
// stretch：非等比铺满（多数现场大屏）
el.style.transform = `scale(${scaleX}, ${scaleY})`;
el.style.transformOrigin = "top left";
```

4. 等比完整可见：`Math.min(scaleX, scaleY)` 并居中；等比裁切铺满：`Math.max`。

## 事件约定

- 缩放计算完成后派发**自定义事件**（如 `app:screen-scale`）。
- **禁止**在缩放函数或监听里 `window.dispatchEvent(new Event("resize"))`，易与 `ResizeObserver` 死循环。
- 图表同时监听：自定义 scale 事件 + 容器 `ResizeObserver`。

## CSS 配套

- 相关节点：`overflow: hidden`
- 网格子项：`min-width: 0; min-height: 0`
- 字号可用 `clamp(...)`，但整体对齐仍依赖统一 scale，避免模块各自用 vw 漂移
