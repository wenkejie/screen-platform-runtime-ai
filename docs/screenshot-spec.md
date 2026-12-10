# Screenshot Spec — 全国图书零售监测数据

- Reference: `docs/references/030-book-retail-monitor.png`（本次导入原图）
- Source pixels: **1024 × 497**（推断为 1920×1080 大屏缩略截图）
- Target viewport: **1920 × 1080**, `scaleMode=fit`
- Theme: cyber navy + neon cyan HUD
- External HTML twin: `bdv-030` / BigDataView「030 全国图书零售检测中心」
- Pipeline: `skills/frontend-dashboard-skills` via `design-image-import`

## Region inventory (% of canvas, inferred)

| ID | Region | x% | y% | w% | h% | Role |
| --- | --- | --- | --- | --- | --- | --- |
| H1 | Brand | 1 | 1 | 26 | 6 | CNONIX 国家标准应用成果展示 |
| H2 | Title | 28 | 0 | 44 | 9 | 全国图书零售监测数据 / 2017年1月 |
| L1 | 畅销书排行 | 1 | 10 | 24 | 46 | table；选中行可展开封面卡（本版用表格） |
| L2 | 出版社排行 | 1 | 57 | 24 | 41 | 按综合热度排名 |
| C1 | KPI strip | 26 | 10 | 48 | 10 | 5 个指标 |
| C2 | 交换书目数据地图 | 26 | 20 | 48 | 78 | china map + 黄点热力 + 省悬浮卡 |
| R1 | 分类销售占比 | 75 | 10 | 24 | 22 | donut，中心「17% 其他」 |
| R2 | 分类库存占比 | 75 | 32 | 24 | 22 | donut，中心「14% 其他」 |
| R3 | 各地区销售码洋排行 | 75 | 54 | 24 | 22 | **横向**柱图 |
| R4 | 全国市场图书走势图 | 75 | 76 | 24 | 22 | 柱 + 折线双轴 |

## Design tokens (estimated)

| Token | Value |
| --- | --- |
| color.background | `#000B24` |
| color.panel | `#061833` |
| color.accent | `#00E5FF` |
| color.text | `#E8F4FF` |
| color.hotspot | `#F0F000` |
| color.mapFill | `#0A2A55` |
| color.mapBorder | `#3ECBFF` |
| decorative bg | `/screen-assets/030/bg.png`（无标题/数字，仅氛围） |

## Component → Widget map (component-development)

| Region | Widget | Data contract |
| --- | --- | --- |
| Brand / titles / section labels | `builtin.text` | props.content |
| KPI strip | `metric.kpi` | `{label,value,unit}[]` |
| China map | `chart.map` map=`china` | `{name,value}[]` |
| 畅销书 / 出版社 | `table.basic` | row objects |
| 分类销售 / 库存 | `chart.pie` | `{name,value}[]` |
| 地区码洋 | `chart.bar` + 横轴覆盖 | `{region,amount}[]` |
| 市场走势 | `chart.bar` + `seriesField` | `{month,value,series}[]`；第二系列 `type:line` |

Hierarchy: Screen → Header texts → Left tables → Center KPI+map → Right charts.

## Chart inventory

| Chart | Type | Visible labels（可读）/ mock |
| --- | --- | --- |
| KPI | metric | 书目数据 **367** 万；品种数 **26.7** 万；销售码洋 **3749** 万元；单位数 **22**；库存码洋 **6365** 万元 |
| Map | map | 省级热力；甘肃 HUD：上传 12.7 万条 / 品种 1.84 万 / 销售 8.34 万 / 库存 37.9 万（mock） |
| Sales pie | donut | 中心 17% 其他；图例含社科/少儿/经济等（部分 inferred） |
| Stock pie | donut | 中心 14% 其他；交通/传记/体育等（部分 inferred） |
| Region | bar(H) | 浙江 → 云南 → 上海 → 湖南 → … |
| Trend | bar+line | 1–12 月；销售码洋 + 同比增长 |

未从像素精确读出的数值一律标为 **mock**。

## Asset inventory

| Asset | Usage |
| --- | --- |
| `docs/references/030-book-retail-monitor.png` | 分析与验收对照 |
| `/screen-assets/030/bg.png` | 装饰底（自 BDV-030 `img/bg.png`） |
| 内置 `china` | 地图几何 |
| 书封缩略图 | **gap**（无独立切图则表格代替展开卡） |

## Asset rules

- 禁止整张设计图作 `viewport.background.image`
- 禁止含标题/数字/图例的内容切图（防重影）
- 标题、KPI、图例一律 Widget / 代码渲染

## Responsive / scaling

- 固定 1920×1080，`scaleMode=fit`
- 原图约 2.06:1，略宽于 16:9 → 以 BDV 1920×1080 为准（inferred）

## Uncertainties

- 饼图图例部分字迹不清 → mock 分类名
- 地图黄点为散点层，当前用省级 `value` 热力近似（gap）
- 甘肃圆形 HUD 为自定义 overlay（gap，用 map tooltip 降级）
- 畅销书展开封面卡（gap）

## Visual acceptance checklist

- [x] Brand + 居中主标题 + 2017年1月
- [x] 左侧两个排行面板
- [x] 中部 5 KPI + 中国地图
- [x] 右侧双饼 + 横条地区排行 + 走势双轴
- [x] 无整图背景重影；标题不与底图文字叠字

详见 `docs/visual-acceptance.md`（`pass-with-gaps`）。
