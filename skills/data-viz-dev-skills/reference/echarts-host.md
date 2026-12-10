# ECharts 宿主约定（跨项目）

## 生命周期

1. 容器 `clientWidth/Height <= 0` 时**不要** `echarts.init`。
2. 挂载后：有尺寸再 init → `setOption` → `resize`。
3. 数据变更：更新 option，避免重复 init。
4. 卸载：`chart.dispose()`，移除 scale 监听，断开 `ResizeObserver`。

## Resize 策略

```ts
// 伪代码
function safeResize() {
  if (!el || el.clientWidth <= 0 || el.clientHeight <= 0) return;
  if (!chart) { render(); return; }
  chart.resize();
}

window.addEventListener(SCALE_EVENT, () => rafRaf(safeResize));
new ResizeObserver(() => rafRaf(safeResize)).observe(el);
```

- 双 `requestAnimationFrame` 可避开 transform 尚未生效的 0×0 帧。
- 按需 `echarts.use([...])`，只注册用到的模块。

## Option 质量

- `backgroundColor: "transparent"`
- 直角坐标系：`grid.containLabel: true`
- 深色大屏：深色 tooltip，轴与分割线低对比，标签可读
- **业务数据**来自数据层 / props，不要把 `series.data` 写死在样式补丁里

## 类型边界

- 指标卡 / KPI：**不要**写入 `grid` / `series` / ECharts advancedOptions
- 仅图表组件消费 option
