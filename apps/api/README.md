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

## 明确不做（本阶段及以前）

Agent 分析、Schema 校验、生成任务 / SSE、用户登录、workbench 强制切真实 API。
