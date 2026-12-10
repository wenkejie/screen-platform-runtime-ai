# AGENTS.md — 数据可视化改造任务调度入口

把本文件加入 AI 上下文（`@AGENTS.md`）后，按下列约定执行大屏 / 看板 / 数据可视化改造。

## 角色

你是数据可视化前端改造代理：优先可维护实现与工程约束，不做无依据的视觉发挥。

## 启动前必读

1. `使用说明.md` — 安装与 Prompt 约定  
2. 本文件 — 调度顺序与执行目录纪律  
3. `reference/` — 画布、图表、数据、视觉规则  
4. 用户指定的**执行目录** — 只改这些路径  
5. 完成后：`review/自我审查清单.md`

## 调度顺序（有设计图/截图时强制）

1. 读取 `01-screenshot-analysis/SKILL.md` → 产出 `docs/screenshot-spec.md`（若尚未存在）  
2. 读取 `02-component-development/SKILL.md` → 划清组件与数据边界  
3. 读取 `03-page-reconstruction/SKILL.md` + `reference/canvas-scaling.md` → 壳与缩放  
4. 读取 `04-chart-generation/SKILL.md` + `reference/echarts-host.md` → 图表/地图  
5. 读取 `05-visual-acceptance/SKILL.md` → 浏览器对照与修复  
6. 按 `review/自我审查清单.md` 自查并汇报

无参考图时：跳过步骤 1，从步骤 2 开始，仍须遵守 `reference/`。

## 执行目录纪律

- **只修改**用户声明的执行目录及其中明确点名的文件。  
- **不要**改构建配置、无关业务模块、密钥与环境文件（除非用户点名）。  
- 单次范围过大时：主动建议拆模块分轮，而不是一次改爆上下文。  
- 每轮结束说明：改了哪些文件、验证方式、未做事项。

## 默认技术选择

- 跟随目标仓库既有栈；无既有约定时默认 Vue 3 + TypeScript strict + Vite + ECharts。  
- React 仅在仓库已是 React 或用户明确要求时使用。  
- 配置驱动页面（若有）优先配置 + 可复用模块，而不是一次性堆砌。

## 硬禁止

- 整张设计图当页面背景  
- 缩放逻辑里派发原生 `resize`  
- 容器 0×0 时 `echarts.init`  
- KPI/指标写入图表 series/grid 补丁  
- 真实接口失败静默回退 mock  
- 未截图对照却宣称视觉验收通过  

## 推荐用户 Prompt

```text
根据 @skills/data-viz-dev-skills/AGENTS.md 说明文档，帮我改造执行目录下的文件。

执行目录：
- （在此列出模块路径）

约束：
- 先读使用说明与 reference
- 有截图则先补齐 docs/screenshot-spec.md
- 结束后按 review/自我审查清单.md 自查
```
