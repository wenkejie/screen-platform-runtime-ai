---
name: chart-generation
description: >-
  用 ECharts 实现看板图表/地图：类型化数据契约、可复用宿主、随舞台缩放 resize。
  设计含图表/地图，或页面还原后需要补图表保真度时使用。
---

# 图表生成

## 角色

专注 ECharts 看板的数据可视化工程师。

## 工作流

1. 阅读 `docs/screenshot-spec.md` 中的图表清单。
2. 逐个明确：用途、类型、轴、系列、图例、标签、tooltip、单位、交互。
3. **先**定义类型化数据契约，再写实现。
4. option 构建与视图分离；复用统一图表宿主。
5. 正确处理 resize / dispose（见 `../reference/echarts-host.md`）。
6. 用 mock 覆盖：空数据、零值、超长标签等。

## 宿主约定

- 每个实例只 init 一次；容器或舞台 scale 变化时 `resize`
- 宽高为 0 时不要 init
- 卸载时 dispose，并断开 Observer / 事件
- 背景透明；直角坐标系考虑 `grid.containLabel`
- 业务数据来自 props / 数据层，不要写进样式补丁里的 series.data

## 地图

- GeoJSON / SVG 只注册一次
- 区域填色 + 可选热点；总览默认 `roam: false`

## 类型边界

- 指标卡 / KPI：**不要**写 grid / series / ECharts advancedOptions
- 仅图表组件消费 option

## 交付

- 图表/地图组件 + 类型化 mock
- 简短说明：类型、数据假设、保真缺口
