# AGENTS.md

## 项目角色

本仓库正在演进为 **ScreenAgent**：本地优先的 AI 大屏生成工作台。

产品主链路：**截图 / 文字 → Screen Schema（中间态，校验与确认）→ 完整可独立运行的 Vue 3 项目**（Vite + TypeScript + ECharts），经 Runner 构建预览与视觉验收后导出。现有 `screen-platform` 的 protocol / runtime-vue / chart-engine / workbench 能力作为演进资产复用，见 [`docs/screenagent-package-mapping.md`](docs/screenagent-package-mapping.md)。

长期目标仍是可扩展、可演进、可被 AI 与人类共同维护；优先长期可维护性，而不是短期堆功能。分阶段执行，**每次只做一个阶段**；总方案见 [`docs/ScreenAgent-本地Cursor开发总方案.md`](docs/ScreenAgent-本地Cursor开发总方案.md)。

## 架构原则

所有代码、文档、目录设计和技术决策必须遵循以下原则。

## 技术栈基线

项目默认采用以下基础技术栈：

- Vue 3: 工作台前端、生成项目与 Widget/组件渲染。
- Vite: 应用开发、构建和本地预览工具。
- Pinia: 前端状态管理。
- Vitest: 单元测试和运行时协议测试。
- zod / ajv: TypeScript 与 JSON Schema 校验（生成契约与配置）。
- TypeScript strict: 所有新增 TypeScript 代码必须兼容 strict 模式。
- Python 3.12 + FastAPI: API 与服务（`apps/api`，Phase 1+）。
- PostgreSQL + Redis: 持久化与任务辅助（docker-compose 草案已占位）。
- LangGraph（或等价节点接口）: Agent 编排（`agent/`，后续阶段）。
- Playwright: Runner 视觉验收。

**Node.js 建议 22 LTS**（与总方案一致）；根 `package.json` engines 实际 bump 放 Phase 1，避免与骨架提交混提。

除非有明确架构原因，不引入 React 技术栈。Runtime Core 保持 UI 框架无关；Vue 实现放在 `runtime-vue` / 未来 `screen-components` 或应用适配层。

### Configuration Driven

- 平台能力应尽量通过配置、协议和 schema 表达。
- Screen Schema 是分析、规划、代码生成与验收之间的统一契约；**不是**最终交付的唯一形态——交付物是可独立运行的 Vue 源码项目。
- 新增配置时必须定义清晰的类型、默认值、兼容策略和迁移路径。
- 配置格式应保持稳定、可序列化、可校验，方便存储、传输、回放和 AI 生成。

### Runtime First

- 优先设计运行时协议与生成项目可运行性，再扩展编辑器能力。
- 生成项目必须能脱离 ScreenAgent 服务独立安装、构建与运行。
- 编辑器 / 工作台产生的中间态必须能被校验与消费。
- 运行时行为应可测试、可回放、可降级。

### Widget First / Component Assets

- Widget 与可复用大屏组件是平台扩展单元。
- 每个组件必须有明确的 props schema、data schema、events、slots 或扩展点。
- 组件不应直接耦合具体业务页面或全局状态。
- 优先复用、隔离、预览、Mock 与独立测试。

### Plugin Architecture

- 新能力优先以插件形式接入，而不是修改核心流程。
- 核心只提供协议、注册机制、生命周期和最小公共能力。
- 插件必须声明自身能力、依赖、配置 schema 和兼容版本。
- 跨插件通信必须通过明确协议。

### AI Friendly

- 代码、配置、文档和示例应便于 AI 理解、生成、修改和验证。
- 重要协议必须有类型定义、说明文档和最小示例。
- 避免过度魔法、隐式约定和无法静态分析的写法。
- 命名应稳定、语义明确，目录结构应反映架构边界。
- Agent 不得在宿主机执行任意 Shell；Runner 受控执行。

### TypeScript Strict

- 所有新增 TypeScript 代码必须兼容 strict 模式。
- 不允许为了省事使用 `any`，除非有局部注释解释原因和收敛边界。
- 公共 API、配置协议、插件协议和 Widget 协议必须显式导出类型。
- 类型设计应服务运行时校验和长期兼容，而不是只让编译通过。

## 开发原则

- 优先保持目录、命名和代码风格一致。
- 修改前先阅读相关模块，不做无关重构。
- 变更应尽量小而清晰；**单阶段单主题**（尤其禁止业务与大规模 rename 混提）。
- 新增公共能力时，需要补充最小可用文档或示例。
- 涉及用户可见行为的变更，应补充测试或说明验证方式。
- 在没有明确指令时，优先选择更符合上述架构原则的实现。
- 任何偏离架构原则的实现，都必须在代码注释、文档或变更说明中解释原因。

## 目录约定

- `apps/`: 可运行应用。当前含 `workbench`（演进目标 `web`）、`runtime`（视觉基准）、`api` / `runner`（Phase 0 占位）等。
- `packages/`: 可复用包（protocol → screen-schema 等映射见 mapping 文档）。
- `agent/`: Agent 编排骨架（Phase 0 占位；现有 `packages/screen-agent` 后续迁入）。
- `templates/`: 生成项目脚手架（如 `vue3-dashboard`）。
- `skills/`: Cursor/Agent 领域流程；保留 `frontend-dashboard-skills` 与 `data-viz-dev-skills`；待补清单见 [`docs/screenagent-skills-backlog.md`](docs/screenagent-skills-backlog.md)。
- `storage/`: 上传/工作区/截图/导出（内容 gitignore）。
- `migrations/`: 数据库迁移占位。
- `docs/`、`mock/`、`scripts/`、`shared/`: 文档、Mock、脚本与小型通用工具。

包映射详情：[`docs/screenagent-package-mapping.md`](docs/screenagent-package-mapping.md)。

## 协作约定

- 不覆盖用户未提交或未说明的改动。
- 提交前优先运行与变更相关的检查。
- 文档和代码中的中文表达保持简洁、明确。

## 大屏视觉与工程基准

生成、还原、改版大屏时，默认以 `apps/runtime/`（智慧动植检业务模块运行总览）为基准：1920×1080 + screenflex 缩放、暗色青光科技风、顶栏三列壳、首页左右栏+中地图、模块卡角标、ECharts 响应缩放事件、mock/datasources 分层。

细则见 `.cursor/rules/runtime-screen-baseline.mdc`（alwaysApply；若本地 Cursor 规则未入库，以仓库文档与 `apps/runtime` 源码为准）。

## 设计图 / 截图导入

用户提供大屏截图、设计图，或提出「导入设计图」「导入图片」「截图还原」时：

1. **现有平台路径**（ScreenConfig + Widget）：调用 `skills/frontend-dashboard-skills/`（经 `.cursor/skills/` 发现），编排入口 `design-image-import`。
2. **ScreenAgent 目标路径**（完整 Vue3 项目）：以总方案 skill（vue3-project-generation 等）为准；待补项见 skills backlog。未就绪前可继续用现有 skills 产出中间态，但交付目标仍指向可独立运行的项目。

禁止把整张设计图当页面背景；视觉对齐 runtime 基准。
