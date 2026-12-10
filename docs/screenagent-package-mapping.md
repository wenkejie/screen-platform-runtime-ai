# ScreenAgent 现有包 ↔ 目标包映射

本文档记录方案 1（演进为 ScreenAgent）下的资产映射。**Phase 0 只文档化，不做大规模物理 rename**，以免打断现有引用与可运行性。

参考：[`ScreenAgent-本地Cursor开发总方案.md`](./ScreenAgent-本地Cursor开发总方案.md) §2.2 / Phase 0。

## 映射表

| 现有路径 | 目标路径（语义） | 说明 | 迁移阶段建议 |
| --- | --- | --- | --- |
| `apps/workbench` | `apps/web` | ScreenAgent 工作台前端 | 后续单阶段 rename + 包名调整 |
| `packages/protocol` | `packages/screen-schema` | Schema 类型与校验（生成契约，非运行时渲染引擎） | Schema 收敛阶段 |
| `packages/runtime-vue` + 相关组件 | `packages/screen-components` | 可复用大屏组件资产 | 组件资产整理阶段 |
| `packages/chart-engine` | `packages/chart-library` | ECharts 组件与配置资产 | 图表资产整理阶段 |
| `packages/theme` | `packages/theme-library` | 主题与设计 Token | 主题资产整理阶段 |
| `packages/screen-agent` | `agent/` | Agent 编排、节点、工具（现有 edit-roles 等能力迁入） | Agent 实装阶段；Phase 0 仅占位 |
| — | `packages/screen-schema` | Screen Schema 生成契约（Zod/JSON Schema；≠ protocol ScreenConfig） | Phase 4 已建包 |
| — | `packages/shared-types` | 公共 TS 类型（新建） | Phase 1+ |
| — | `apps/api` | FastAPI 网关与服务 | Phase 1（本阶段仅目录占位） |
| — | `apps/runner` | 生成项目安装/构建/预览与浏览器验收 | Phase 1+（本阶段仅目录占位） |
| `apps/runtime` | （保留为视觉/工程基准） | 智慧动植检大屏基准，生成与验收对照源 | 不迁走；见 runtime-screen-baseline |
| `skills/frontend-dashboard-skills` | 保留 + 对齐总方案 skill 名 | 导入设计图 / ScreenConfig 工作流 | 与 ScreenAgent skill 清单并存 |
| `skills/data-viz-dev-skills` | 保留 | 数据可视化开发与审查 | 继续服务现有平台与生成项目 |

## 当前仍保留的路径（暂不 rename）

- `apps/admin`、`apps/editor`、`apps/runtime`、`apps/workbench`
- `packages/protocol`、`runtime-core`、`runtime-vue`、`chart-engine`、`theme`、`screen-agent` 等
- 现有 `pnpm` workspace 与脚本保持可运行

## Phase 0 已落地的骨架（无业务实现）

```text
apps/api/                 # FastAPI 占位
apps/runner/              # Runner 占位
agent/{graph,nodes,prompts,tools,router,state}/
templates/vue3-dashboard/ # 生成项目模板占位
storage/{uploads,workspaces,screenshots,exports}/  # 内容 gitignore，保留 .gitkeep
migrations/               # Alembic 等迁移占位
docker-compose.yml        # PG + Redis 草案
.env.example
```

## 纪律

1. **每次只做一个阶段**；物理 rename 单独成阶段，不与业务混提。
2. 主链路目标：Schema 中间态 → 完整可独立运行的 Vue3 项目（非仅 ScreenConfig 片段）。
3. `storage/` 不得直接映射为公开静态目录；路径须经服务端权限与边界校验（Phase 1+）。
4. Node engines 建议提升到 **22 LTS**（与总方案一致）；实际 bump 放 Phase 1，避免本阶段动锁文件。
