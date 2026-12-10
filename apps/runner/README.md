# apps/runner — ScreenAgent Runner

受控执行生成 Vue3 项目的安装、构建、预览，并用 Playwright 固定视口截图做视觉验收。

## 安全边界

- 仅白名单命令：`pnpm install|typecheck|build|preview`（固定 argv，禁止模型拼 shell）
- cwd / 产物路径必须在授权 workspace 内（防 `..` 穿越）
- 命令超时；preview 进程组可杀
- **本阶段不做 Docker 隔离**（本地优先，与 Phase 6 一致）

## 包结构

`screenagent_runner/`：`workspace` / `commands` / `preview` / `capture` / `checks` / `diff` / `pipeline`

## 本地依赖

```bash
cd apps/runner
uv sync --group dev
uv run playwright install chromium
uv run pytest -q
```

API 侧通过 `PYTHONPATH=../runner` 导入；`POST /api/v1/projects/{id}/qa` 触发完整流水线。

产物目录：`storage/workspaces/{project_id}/qa/{stamp}/`（`actual.png`、`diff.png`、`qa-report.json`）。
