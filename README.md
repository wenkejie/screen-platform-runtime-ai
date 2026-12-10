# screen-platform → ScreenAgent

本仓库在 `feat/screenagent-v1` 上按方案 1 演进为 **ScreenAgent**：截图/文字 → Schema 中间态 → 完整可独立运行的 Vue 3 大屏项目。

- 总方案：[`docs/ScreenAgent-本地Cursor开发总方案.md`](docs/ScreenAgent-本地Cursor开发总方案.md)
- 包映射（现有 → 目标）：[`docs/screenagent-package-mapping.md`](docs/screenagent-package-mapping.md)
- Skills 待补清单：[`docs/screenagent-skills-backlog.md`](docs/screenagent-skills-backlog.md)
- Agent 规则：[`AGENTS.md`](AGENTS.md)

Phase 0 已落地目录骨架与文档占位（`apps/api`、`apps/runner`、`agent/`、`templates/vue3-dashboard`、`storage/`、`migrations/`、`docker-compose.yml`、`.env.example`），**无业务实现**；现有 `apps/workbench` / `apps/runtime` 仍可照常运行。

## 目录结构（节选）

```text
├── apps/          # workbench、runtime（基准）、api/runner（占位）…
├── packages/      # protocol、runtime-vue、chart-engine、screen-agent…
├── agent/         # LangGraph 等编排骨架（Phase 0 占位）
├── templates/     # vue3-dashboard 生成模板占位
├── skills/        # frontend-dashboard-skills、data-viz-dev-skills
├── storage/       # 上传/工作区/截图/导出（内容 gitignore）
├── migrations/    # DB 迁移占位
├── docs/
├── docker-compose.yml
└── .env.example
```

## 快速开始

```bash
pnpm install
pnpm dev:workbench   # 现有工作台
# docker compose up -d   # 可选：本地 PG + Redis（Phase 0 草案）
```

Node 建议 22 LTS（engines 实际 bump 见后续 Phase 1）。

## 部署

见 [docs/deployment.md](./docs/deployment.md)。

## 技术栈基线

- Vue 3
- Vite
- Pinia
- Vitest
- zod
- ajv
- TypeScript strict
