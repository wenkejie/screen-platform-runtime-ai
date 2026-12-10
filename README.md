# screen-platform → ScreenAgent

本仓库在 `feat/screenagent-v1` 上按方案 1 演进为 **ScreenAgent**：截图/文字 → Schema 中间态 → 完整可独立运行的 Vue 3 大屏项目。

- 总方案：[`docs/ScreenAgent-本地Cursor开发总方案.md`](docs/ScreenAgent-本地Cursor开发总方案.md)
- 包映射（现有 → 目标）：[`docs/screenagent-package-mapping.md`](docs/screenagent-package-mapping.md)
- Skills 待补清单：[`docs/screenagent-skills-backlog.md`](docs/screenagent-skills-backlog.md)
- Agent 规则：[`AGENTS.md`](AGENTS.md)
- API：[`apps/api/README.md`](apps/api/README.md)

## Phase 1 快速启动

前置：Node **>= 22**、pnpm 9、Docker、[uv](https://docs.astral.sh/uv/)（Python 包管理；本地锁定 **3.11**，目标基线仍为 3.12）。

```bash
# 0. 环境变量
cp .env.example .env

# 1. PostgreSQL + Redis
docker compose up -d

# 2. 前端依赖
pnpm install

# 3. API（首次会 uv sync）
pnpm dev:api
# 另开终端：迁移（Phase 3 核心表）
cd apps/api && uv run alembic upgrade head && cd ../..

# 4. 工作台（默认 http://localhost:5174）
pnpm dev:workbench

# 5. 健康检查
pnpm health:check
# 期望：status=ok，postgres/redis 均为 ok
```

## Phase 3 API（项目 / 资源）

```bash
# 迁移后
curl -s http://127.0.0.1:8000/api/v1/projects | python3 -m json.tool
pnpm test:api
```

- 统一 `/api/v1` 信封 + `request_id`
- 项目 CRUD / versions；`DELETE` 需 `confirm=true`
- `POST /api/v1/assets/upload`（图片白名单 + 路径安全）
- 详见 [`apps/api/README.md`](apps/api/README.md)

工作台 Phase 2 仍默认 Mock；真实 API 接线后续阶段。

## Phase 4 Screen Schema

- 包：[`packages/screen-schema`](packages/screen-schema)（Zod + JSON Schema 2020-12 + fixtures）
- API：`/api/v1/screens*`（Mock ModelRouter；三种输入模式；确认流）
- 工作区右侧 Schema 面板可「从文字生成 / 校验 / 确认」

```bash
pnpm test -- packages/screen-schema/src/screen-schema.test.ts
pnpm test:api
```

## Phase 5 Vue3 项目生成

- 模板：[`templates/vue3-dashboard`](templates/vue3-dashboard)
- API：`POST /api/v1/projects/{id}/generate` → `storage/workspaces/{id}/app/`
- 验收：`pnpm test:api`（含生成；`run_verify` 构建用例在环境允许时执行）

## Phase 6 Agent 工作流

- 编排：[`agent/`](agent/)（State + 节点图 + Mock Provider 注入）
- API：`POST /api/v1/generation/tasks` → 后台 runner；`approve` / `cancel`；`GET /api/v1/tasks/{id}/events`（SSE）
- 工作台：项目工作区 `GenerationTaskPanel`（创建 text 任务、SSE、Approve/Cancel）
- 验收：`pnpm test:api`（含 approve 端到端、cancel、repair 上限）

## Phase 7 Runner 与 Playwright 视觉验收

- Runner：[`apps/runner`](apps/runner)（白名单 pnpm + preview + Playwright 1920×1080 + Pillow diff）
- API：`POST /api/v1/projects/{id}/qa`、`GET .../qa/results`；生成任务可选 `run_visual_qa`
- 工作台：`QaRunnerPanel`
- 验收：`cd apps/runner && uv run pytest`；`pnpm test:api`（`skip_browser` 用例）；有 Chromium 时跑 Playwright 集成测试

## Phase 8 局部修改与修复

- API：`GET/POST .../components|modify|rollback|files`；Mock Patcher（图表类型/颜色/标题）
- 生成物：`data-component-id`；修改前文件 backup，可 rollback
- 工作台：`ModifyPanel`
- 验收：`pnpm test:api`（`test_modify_api`）

## Phase 9 版本、导出与 MVP

- Checkpoint：`POST .../checkpoints`；恢复：`POST .../versions/{n}/restore`
- 导出：`POST .../export` → ZIP + `DELIVERY.md` / `reports/`；`GET .../export/download`
- 工作台：`ExportPanel`
- MVP 清单：[`docs/mvp-checklist.md`](docs/mvp-checklist.md)
- 验收：`pnpm test:api`（`test_export_e2e`）

## Phase 2 工作台页面

`pnpm dev:workbench` 默认进入 ScreenAgent 壳（Pinia + Mock API）：

| 路由 | 说明 |
| --- | --- |
| `#/` | Dashboard |
| `#/projects` | 项目列表 |
| `#/projects/new` | 创建项目 |
| `#/projects/:id` | 项目工作区（四栏 + 任务监控） |
| `#/settings` | 设置占位 |
| `#/editor` | 原大屏生成/编辑能力 |
| `#/preview` | 独立预览 |

```bash
pnpm --filter @screen-platform/workbench typecheck
pnpm test -- apps/workbench/src/api/mock-client.test.ts
```

验收命令摘要：

```bash
docker compose ps
curl -sf http://127.0.0.1:8000/health
pnpm --filter @screen-platform/workbench typecheck
pnpm test:api
```

## 目录结构（节选）

```text
├── apps/
│   ├── workbench/   # Vue3 工作台（演进目标 apps/web，暂不 rename）
│   ├── runtime/     # 视觉/工程基准
│   ├── api/         # FastAPI（Phase 1）
│   └── runner/      # 占位
├── packages/
├── agent/           # 编排骨架（占位）
├── templates/
├── skills/
├── storage/
├── migrations/      # 仓库级占位；API 迁移在 apps/api/alembic
├── docker-compose.yml
└── .env.example
```

## 部署

见 [docs/deployment.md](./docs/deployment.md)。

## 技术栈基线

- Vue 3 / Vite / Pinia / TypeScript strict
- Node 22+、pnpm 9
- FastAPI / SQLAlchemy Async / Alembic / Redis
- PostgreSQL 16、Redis 7（docker compose）
