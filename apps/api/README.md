# apps/api — ScreenAgent FastAPI（Phase 1）

Python **>=3.11**（本机用 uv 锁定 3.11；目标基线 3.12）。依赖由 [uv](https://docs.astral.sh/uv/) 管理。

## 准备

```bash
# 仓库根目录
cp -n ../../.env.example ../../.env   # 若尚无 .env
docker compose -f ../../docker-compose.yml up -d

cd apps/api
uv sync --group dev
uv run alembic upgrade head
```

## 启动

```bash
# 仓库根
pnpm dev:api

# 或本目录
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## 健康检查

`GET /health`

```json
{
  "status": "ok",
  "postgres": "ok",
  "redis": "ok",
  "version": "0.1.0"
}
```

任一依赖失败时返回 **503** 且 `status=degraded`。

```bash
curl -i http://127.0.0.1:8000/health
pnpm health:check   # 仓库根
```

## 测试

```bash
uv run pytest
# 或
pnpm test:api
```

无 PG/Redis 时，形状校验用例仍会通过；联通用例会 `skip`。

## 明确不做（本阶段）

Agent 编排、截图分析、代码生成、鉴权与业务 CRUD。
