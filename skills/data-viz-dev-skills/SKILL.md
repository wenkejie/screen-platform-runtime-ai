---
name: data-viz-dev
description: >-
  编排可移植的数据可视化/大屏开发流程：截图分析、组件边界、固定画布缩放还原、
  ECharts 契约、Mock/真实数据分层、视觉验收。适用于大屏、看板、ECharts、
  数据可视化、导入设计截图，或用户提到 data-viz-dev skills 时。
  Orchestrates portable dashboard/large-screen workflow (analysis → components →
  scale shell → charts → visual QA).
---

# 数据可视化开发流程（编排）

跨项目通用的大屏 / 看板开发编排技能。先读本文件，再打开同目录子 skill 与 `reference/`。

完整安装与 Prompt 见 **`使用说明.md`**；整包调度见 **`AGENTS.md`**。

## 何时使用

- 新建或改版大屏 / 运营看板 / 监控驾驶舱
- 用户提供设计图、截图，要求还原或切图
- 需要统一：画布缩放、图表 resize、Mock/真实分层、视觉验收
- 用户明确提到 `data-viz-dev` / 数据可视化开发流程 skills

## 强制顺序

有设计图/截图时，**按序**执行（不可跳过分析直接堆页面）：

1. `01-screenshot-analysis` → `docs/screenshot-spec.md`
2. `02-component-development` → 组件清单与数据契约
3. `03-page-reconstruction` → 壳、布局、缩放
4. `04-chart-generation` → 图表/地图与 mock
5. `05-visual-acceptance` → 浏览器对照 → `docs/visual-acceptance.md`
6. `review/自我审查清单.md` → 自查

无图纯代码新建：可从 02 开始，仍须遵守 `reference/`。

## 项目适配

1. **先读目标仓库**：包管理、框架、路由、组件库、lint。
2. **默认栈**（可被覆盖）：Vue 3 + TypeScript strict + Vite + ECharts；React 仅在已是 React 或用户要求时用。
3. **产物**：可运行页面 + 可替换数据接口；若有配置驱动协议则对齐，否则用常规组件树。
4. 不要把 screen-platform 专有名词当硬依赖；「Widget / 配置」仅作可选形态理解。

## 工程硬约束（摘要）

完整条文见 `reference/`。

| 主题 | 规则 |
| --- | --- |
| 画布 | 固定设计尺寸（常 1920×1080）+ 统一 `transform: scale`；禁止零散 `%`/`vw` 拼定位 |
| Scale 事件 | 缩放后派发自定义事件；**禁止**在缩放逻辑里 `dispatchEvent(resize)` |
| 图表 | 0×0 不 init；ResizeObserver + scale → resize；卸载 dispose |
| 切图 | 禁止整图背景；标题/KPI/图例代码实现 |
| 数据 | Mock 定形状；真实失败宁显空，禁止静默灌 mock |
| 类型 | KPI 不写图表 grid/series 补丁 |

## 交付清单

- [ ] `docs/screenshot-spec.md`（有参考图时）
- [ ] 可运行入口与缩放壳
- [ ] 组件/图表边界清晰、类型完整
- [ ] mock / 真实可切换
- [ ] `docs/implementation-notes.md`
- [ ] `docs/visual-acceptance.md`（真实截图后才可标 pass）

## 反例

- ❌ 未分析截图就写满页  
- ❌ 整图背景 / PNG 内嵌标题重影  
- ❌ 图表不响应缩放，或 scale 时派发原生 resize  
- ❌ KPI 写入 ECharts advancedOptions  
- ❌ 真实失败偷偷回退 mock  
- ❌ 未浏览器对照却声称验收通过  
