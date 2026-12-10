# apps/workbench

ScreenAgent 工作台（演进目标 `apps/web`，暂不 rename）。

## 开发

```bash
pnpm --filter @screen-platform/workbench dev
# http://localhost:5174
```

## Phase 2 路由

- `#/` Dashboard
- `#/projects` / `#/projects/new` / `#/projects/:id`
- `#/settings`
- `#/editor` 原编辑器
- `#/preview` 独立预览

数据来自 `src/api/mock-client.ts` + Pinia stores；不接真实 Agent。
