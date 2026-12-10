# ScreenAgent MVP 验收清单

对照 [`ScreenAgent-本地Cursor开发总方案.md`](./ScreenAgent-本地Cursor开发总方案.md) §13。状态以 `feat/screenagent-v1` Phase 0–9 为准。

| # | 条件 | 状态 | 说明 |
| --- | --- | --- | --- |
| 1 | 截图或文字输入可创建任务 | 部分 | 文字路径完整；截图走 Mock Vision，非高保真 |
| 2 | 生成有效 Screen Schema | 具备 | Zod + Pydantic 双端校验 + Mock analyze |
| 3 | 生成完整 Vue3 项目源码 | 具备 | `templates/vue3-dashboard` → workspace `app/` |
| 4 | 项目可独立安装、构建、运行 | 具备 | 模板自带 scripts；导出 ZIP + `DELIVERY.md` |
| 5 | 图表正常显示 | 具备 | ECharts + Mock series（非真实业务数据） |
| 6 | Playwright 自动截图 | 具备 | Runner pipeline；无 Chromium 时测试 skip |
| 7 | QA 报告真实反映问题 | 具备 | `qa-report.json` / Evaluation；对比依赖参考图 |
| 8 | 至少一次局部修改 | 具备 | Mock Patcher（类型/颜色/标题）+ rollback |
| 9 | 能导出独立项目 | 具备 | `POST .../export` ZIP，排除 `.env` / `node_modules` |

## 仍为 Mock / 后续

- 真实 Vision / LLM Coding / LangGraph 依赖
- Docker Runner 隔离
- 登录与多租户
- 截图端到端无人工全自动闭环

## 建议本地验收命令

```bash
docker compose up -d
pnpm dev:api
pnpm test:api
cd apps/runner && uv run pytest -q
pnpm --filter @screen-platform/workbench typecheck
```
