# ScreenAgent Skills 清单（Phase 0）

对齐 [`ScreenAgent-本地Cursor开发总方案.md`](./ScreenAgent-本地Cursor开发总方案.md) §7。

本阶段**不新建全部 skill 文件**；列出与现有 skills 的对照及待补项。

## 已有（保留）

| 现有路径 | 用途 |
| --- | --- |
| `skills/frontend-dashboard-skills/` | 导入设计图 → ScreenConfig / Widget（screenshot-analysis、component-development、page-reconstruction、chart-generation、visual-acceptance） |
| `skills/data-viz-dev-skills/` | 数据可视化开发、审查与中文使用说明 |
| `.cursor/skills/design-image-import/` | 编排入口（软链/发现） |

## 总方案目标 skill（待补）

| 目标 skill | 路径建议 | 状态 | 备注 |
| --- | --- | --- | --- |
| screenshot-analysis | `skills/screenshot-analysis/` | 部分覆盖 | 现有 frontend-dashboard 版偏 ScreenConfig；ScreenAgent 版产出 Screen Schema |
| design-system-extraction | `skills/design-system-extraction/` | 待建 | Token / CSS Variables |
| layout-reconstruction | `skills/layout-reconstruction/` | 待建 | Vue3 布局还原（可对照 page-reconstruction） |
| echarts-generation | `skills/echarts-generation/` | 部分覆盖 | 对照 chart-generation；目标为独立 Vue 图表组件 |
| vue3-project-generation | `skills/vue3-project-generation/` | 待建 | **方案 1 核心**：生成完整可独立运行项目 |
| mock-data-generation | `skills/mock-data-generation/` | 待建 | Mock + 类型 + API |
| visual-acceptance | `skills/visual-acceptance/` | 部分覆盖 | 现有版对照 runtime；ScreenAgent 版对接 Runner/Playwright |
| code-repair | `skills/code-repair/` | 待建 | 按缺陷最小化改源码 |

## 原则

- Skill 提供领域流程，不替代主工作流（LangGraph / API）。
- 新建 skill 时优先复用 `frontend-dashboard-skills` / `data-viz-dev-skills` 经验，避免重复造轮。
- 物理落地放到对应功能阶段，不在 Phase 0 批量空壳化。
