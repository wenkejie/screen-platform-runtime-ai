# apps/api — ScreenAgent FastAPI

Python **>=3.11**（本机 uv 锁定 3.11；目标基线 3.12）。

## 准备

```bash
# 仓库根
cp -n .env.example .env
docker compose up -d

cd apps/api
uv sync --group dev
uv run alembic upgrade head
```

## 启动

```bash
pnpm dev:api
# 或
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Phase 1：健康检查

`GET /health` — 任一依赖失败返回 503 + `degraded`。

## Phase 3：项目 / 资源 API

统一前缀 `/api/v1`，响应信封：

```json
{ "code": 0, "message": "success", "data": {}, "request_id": "uuid" }
```

| Method | Path | 说明 |
| --- | --- | --- |
| POST | `/api/v1/projects` | 创建（owner=`local-dev`） |
| GET | `/api/v1/projects` | 列表 |
| GET/PATCH | `/api/v1/projects/{id}` | 详情 / 更新 |
| DELETE | `/api/v1/projects/{id}?confirm=true` | 删除需确认 |
| GET/POST | `/api/v1/projects/{id}/versions` | 版本 |
| POST | `/api/v1/assets/upload` | 图片上传（png/jpeg/webp/gif，≤10MB） |
| GET | `/api/v1/assets/{id}` | 资源元数据 |

上传写入 `storage/uploads/{project_id}/`，路径限制在 `STORAGE_ROOT` 内。

## 测试

```bash
uv run pytest
# 或仓库根
pnpm test:api
```

## Phase 4：Screen Schema 与输入分析

| Method | Path | 说明 |
| --- | --- | --- |
| POST | `/api/v1/screens/analyze` | 截图分析（Mock Vision） |
| POST | `/api/v1/screens/requirements` | 文字需求（Mock Text） |
| POST | `/api/v1/screens/from-input` | 三种 source_mode 统一入口 |
| GET | `/api/v1/projects/{id}/screens` | Schema 版本列表 |
| GET/PATCH | `/api/v1/screens/{id}` | 查询 / 校验后存新版本 |
| POST | `/api/v1/screens/{id}/validate` | 校验 |
| POST | `/api/v1/screens/{id}/confirm` | 确认（写入 confirmation，新版本） |

共享 fixture：`packages/screen-schema/fixtures/`（TS Zod + Python Pydantic 双端一致）。

## Phase 5：Vue3 项目生成

`POST /api/v1/projects/{id}/generate`

```json
{
  "schema_id": null,
  "schema_json": {},
  "run_verify": false
}
```

- 复制 `templates/vue3-dashboard` → `storage/workspaces/{id}/app/`
- 按 Schema 覆盖 Screen.vue / tokens / mock
- `run_verify: true` 时在目标目录执行 `pnpm install` + `typecheck` + `build`

```bash
# 本地试跑模板
cd templates/vue3-dashboard && pnpm install && pnpm build
```

## Phase 6：Agent 工作流

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/v1/generation/tasks` | 创建 text/screenshot 生成任务并后台执行 |
| GET | `/api/v1/generation/tasks/{id}` | 任务状态 / runs / events |
| POST | `/api/v1/generation/tasks/{id}/approve` | 解除 approval interrupt |
| POST | `/api/v1/generation/tasks/{id}/cancel` | 取消 |
| GET | `/api/v1/generation/tasks/{id}/artifacts` | workspace_path + schema |
| GET | `/api/v1/tasks/{id}/events` | SSE（`agent_started` / `progress` / `task_completed` 等） |

编排包：仓库根目录 `agent/`（由 API `workflow_runtime` 注入 Mock ModelRouter + `generate_project`）。

## Phase 7：Runner / Visual QA

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/v1/projects/{id}/qa` | install/build/preview + Playwright；`skip_browser` 可只跑构建 |
| GET | `/api/v1/projects/{id}/qa/results` | Evaluation 历史 |

实现包：[`apps/runner/screenagent_runner`](../runner)。生成任务字段 `run_visual_qa`（默认 false）可在 QA 节点调用 Runner。

## Phase 8：局部修改

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/v1/projects/{id}/components` | 组件清单（schema / Screen.vue） |
| POST | `/api/v1/projects/{id}/modify` | 自然语言局部修改（Mock Patcher） |
| POST | `/api/v1/projects/{id}/rollback` | 恢复最近 Screen.vue backup |
| GET | `/api/v1/projects/{id}/files` | workspace 白名单文件列表 |
| GET | `/api/v1/projects/{id}/files/content` | 读白名单文件 |

## Phase 9：Checkpoint / 导出

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/v1/projects/{id}/checkpoints` | 文件系统快照 + ProjectVersion |
| POST | `/api/v1/projects/{id}/versions/{n}/restore` | 从快照恢复 app/ |
| POST | `/api/v1/projects/{id}/export` | ZIP 导出（含 DELIVERY.md / reports） |
| GET | `/api/v1/projects/{id}/export/download?name=` | 仅允许本项目 exports 目录 |

## 明确不做（本阶段及以前）

真实高保真 Vision、强制 LangGraph、真实 LLM 局部编辑、Docker Runner 隔离、生成项目内 Git 远程托管、用户登录。
