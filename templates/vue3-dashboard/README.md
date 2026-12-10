# templates/vue3-dashboard

ScreenAgent 生成用 Vue3 + Vite + TypeScript + ECharts 脚手架。

- 设计画布 1920×1080，`screenScale` 铺满视口（可非等比）
- 图表：`EChartHost`（init / resize / dispose，监听 `screen-platform:scale`）
- **可独立安装运行**，不依赖 ScreenAgent 服务

```bash
cd templates/vue3-dashboard
pnpm install
pnpm dev
pnpm build
```

生成器会复制本模板到 `storage/workspaces/{project_id}/app/`，再按 Screen Schema 覆盖 `Screen.vue` / tokens / mock。
