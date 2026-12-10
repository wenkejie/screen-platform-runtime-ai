# Frontend Dashboard Skills

面向截图切图还原、Vue3 大屏、ECharts 图表和视觉验收的独立 Agent Skills。

本仓库中，**导入设计图 / 导入图片时必须调用本目录 skills**（见 `AGENTS.md` 与 `.cursor/rules/design-image-import.mdc`）。

> **跨项目复用**：已提炼为与平台解耦的技能包 → [`../data-viz-dev-skills/`](../data-viz-dev-skills/)。  
> 其他仓库请用该包（或执行其 `scripts/install-data-viz-skills.sh` 安装到本机全局 Skills）。

## Skills

| Skill | 用途 | 推荐触发时机 |
|---|---|---|
| `screenshot-analysis` | 截图分析、布局测量、设计规范提取 | 收到截图后首先执行 |
| `page-reconstruction` | 将设计规范还原为可运行页面 / ScreenConfig | 分析完成后 |
| `chart-generation` | ECharts 图表实现与数据契约 | 页面包含图表时 |
| `component-development` | 组件拆分、类型、样式和数据边界 | 页面搭建和重构时 |
| `visual-acceptance` | 浏览器截图对比、问题分级和修复 | 页面实现后 |

编排入口（平台专用）：`.cursor/skills/design-image-import/SKILL.md`。

## 在本仓库的发现方式

Cursor 通过 `.cursor/skills/` 软链发现上述五个 skill（指向本目录各子 skill）。无需再 `npx skills add`。

Workbench「导入设计图」走 `createDesignTemplateWithAi`，会把 `DESIGN_IMAGE_IMPORT_SKILL_BRIEF` 注入模型提示，并附带自动版面分析草稿。

## 推荐工作流

1. `screenshot-analysis`：输入截图，先生成 `docs/screenshot-spec.md`。
2. `component-development`：根据组件清单确定 Widget / 组件边界和数据接口。
3. `page-reconstruction`：搭建 ScreenConfig / 页面骨架；切图只用空框，标题图标代码实现。
4. `chart-generation`：实现 `chart.*` 及 mock 数据。
5. `visual-acceptance`：启动浏览器，按原图尺寸截图、对比、修复。

## 推荐项目约束

- 默认 Vue 3 + TypeScript + Vite + ECharts；本仓库以 ScreenConfig + runtime-vue 为准。
- 默认参考画布 1920×1080，但必须根据原图尺寸调整。
- 所有模拟数据必须显式标记，不得伪装成实时数据。
- 先还原布局和视觉，再增加动画。
- 只有真实执行过浏览器截图对比，才能标记视觉验收通过。
- 禁止把整张设计图当作页面背景；禁止使用含标题/数字/图例的内容切图（避免重影）。

## 示例任务提示词

```text
请按 frontend-dashboard-skills 的工作流实现我提供的大屏截图。
先执行 screenshot-analysis，只输出并保存 docs/screenshot-spec.md，
不要提前写页面。等待我审核后，再依次执行组件开发、页面还原、
图表生成和视觉验收。产物为可运行 ScreenConfig。
```
