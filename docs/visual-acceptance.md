# Visual Acceptance — 030 全国图书零售监测数据

- Reference: `docs/references/030-book-retail-monitor.png` (1024×497)
- Output viewport: **1920×1080**
- Capture: `docs/references/030-preview-1920.png`
- Tools: workbench `#/preview` + CDP `Page.captureScreenshot`
- Status: **pass-with-gaps**

## Checks

| Check | Result |
| --- | --- |
| Brand + 居中主标题 + 2017年1月 | pass |
| 左侧畅销书 / 出版社排行 | pass |
| 中部 5 KPI（含销售码洋 3749） | pass |
| 中国地图 `chart.map` | pass（省名默认隐藏，hover 显示） |
| 右侧双 donut + 中心百分比 | pass |
| 地区横条 + 省名标签 | pass（修复 chart-engine 嵌套 `data` / preserveChartData） |
| 走势柱+折线双轴 | pass |
| 装饰底无内容重影 | pass（`/screen-assets/030/bg.png`） |

## Issues

| Sev | Issue | Notes |
| --- | --- | --- |
| P2 | 无 HUD 切角面板框 / 扫描装饰 | CSS 后续增强 |
| P2 | 地图黄点散点层 | 现用省级热力近似 |
| P2 | 甘肃圆形 HUD 卡 | 现用 map tooltip 降级 |
| P3 | 畅销书封面展开卡 | 表格行代替 |
| P3 | KPI 图标条样式弱于原图 | `metric.kpi` default variant |

## Fixes applied this pass

- KPI 销售码洋改为可读值 3749；出版社名对齐原图
- 装饰背景接入空底 `bg.png`
- `chart-engine`：允许 advancedOptions 嵌套轴 `data`；`preserveChartData` 不再在 `xAxis.type=value` 时回写类目
- 地区排行改为横向柱图并显示省名

## Final

`pass-with-gaps`
