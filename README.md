# screen-platform

大屏可视化平台项目骨架。

## 目录结构

```text
screen-platform/
├── AGENTS.md
├── README.md
├── LICENSE
├── .gitignore
├── package.json
├── docs/
│   ├── architecture.md
│   ├── roadmap.md
│   └── specs/
│       ├── screen-config.md
│       ├── runtime.md
│       ├── widget.md
│       ├── datasource.md
│       ├── chart.md
│       ├── plugin.md
│       ├── theme.md
│       └── migration.md
├── apps/
│   ├── admin/
│   ├── editor/
│   └── runtime/
├── packages/
│   ├── protocol/
│   ├── runtime-core/
│   ├── runtime-vue/
│   ├── widget-engine/
│   ├── chart-engine/
│   ├── datasource-engine/
│   ├── mock-server/
│   ├── widget-sdk/
│   ├── plugin-sdk/
│   └── theme/
├── shared/
├── mock/
│   ├── screens/
│   └── data/
└── scripts/
```

## 快速开始

```bash
pnpm install
```

当前仓库只包含基础目录结构，具体应用与包将在后续迭代中补充。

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
