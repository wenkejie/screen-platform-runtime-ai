# AGENTS.md

## 项目角色

本仓库用于开发 `screen-platform`，一个面向大屏、看板、可视化编排与运行的工程化平台。

本项目的长期目标是建立一个可扩展、可演进、可被 AI 和人类共同维护的大屏平台。所有实现都应优先服务长期可维护性，而不是短期快速堆功能。

## 架构原则

所有代码、文档、目录设计和技术决策必须遵循以下原则。

## 技术栈基线

项目默认采用以下基础技术栈：

- Vue 3: 前端应用和 Widget 渲染技术。
- Vite: 应用开发、构建和本地预览工具。
- Pinia: 前端状态管理。
- Vitest: 单元测试和运行时协议测试。
- zod: TypeScript 侧 schema 定义、推导和开发期校验。
- ajv: JSON Schema 运行时校验和外部配置校验。
- TypeScript strict: 所有新增 TypeScript 代码必须兼容 strict 模式。

除非有明确架构原因，不引入 React 技术栈。Runtime Core 必须保持 UI 框架无关，Vue 相关实现放在 `runtime-vue` 或应用适配层中。

### Configuration Driven

- 平台能力应尽量通过配置、协议和 schema 表达。
- 页面、组件、数据源、交互、主题和权限不应被硬编码到业务流程中。
- 新增配置时必须定义清晰的类型、默认值、兼容策略和迁移路径。
- 配置格式应保持稳定、可序列化、可校验，方便存储、传输、回放和 AI 生成。

### Runtime First

- 优先设计运行时协议，再设计编辑器或管理端界面。
- 渲染运行时必须轻量、稳定、可独立运行，不能依赖编辑器内部状态。
- 编辑器产生的结果必须能被运行时直接消费。
- 运行时行为应可测试、可回放、可降级。

### Widget First

- Widget 是平台的核心扩展单元。
- 每个 Widget 必须有明确的 props schema、data schema、events、slots 或扩展点。
- Widget 不应直接耦合具体页面、业务接口或全局状态。
- Widget 需要优先考虑复用、隔离、预览、Mock 数据和独立测试。

### Plugin Architecture

- 新能力优先以插件形式接入，而不是修改核心流程。
- 核心只提供协议、注册机制、生命周期和最小公共能力。
- 插件必须声明自身能力、依赖、配置 schema 和兼容版本。
- 插件之间避免隐式耦合，跨插件通信必须通过明确协议。

### AI Friendly

- 代码、配置、文档和示例应便于 AI 理解、生成、修改和验证。
- 重要协议必须有类型定义、说明文档和最小示例。
- 避免过度魔法、隐式约定和无法静态分析的写法。
- 命名应稳定、语义明确，目录结构应反映架构边界。

### TypeScript Strict

- 所有新增 TypeScript 代码必须兼容 strict 模式。
- 不允许为了省事使用 `any`，除非有局部注释解释原因和收敛边界。
- 公共 API、配置协议、插件协议和 Widget 协议必须显式导出类型。
- 类型设计应服务运行时校验和长期兼容，而不是只让编译通过。

## 开发原则

- 优先保持目录、命名和代码风格一致。
- 修改前先阅读相关模块，不做无关重构。
- 变更应尽量小而清晰，避免引入不必要的抽象。
- 新增公共能力时，需要补充最小可用文档或示例。
- 涉及用户可见行为的变更，应补充测试或说明验证方式。
- 在没有明确指令时，优先选择更符合上述架构原则的实现。
- 任何偏离架构原则的实现，都必须在代码注释、文档或变更说明中解释原因。

## 目录约定

- `apps/`: 可运行应用，例如管理端、渲染端、示例站点。
- `packages/`: 可复用包，例如组件库、运行时、协议定义、工具函数。
- `shared/`: 小型通用工具，避免承载业务语义。
- `docs/`: 架构、路线图、规范文档。
- `mock/`: Mock 数据、接口模拟、演示数据。
- `scripts/`: 构建、发布、检查、迁移等脚本。

## 协作约定

- 不覆盖用户未提交或未说明的改动。
- 提交前优先运行与变更相关的检查。
- 文档和代码中的中文表达保持简洁、明确。

## 大屏视觉与工程基准

日后生成、还原、改版大屏，默认以 `apps/runtime/`（智慧动植检业务模块运行总览）为基准：1920×1080 + screenflex 缩放、暗色青光科技风、顶栏三列壳、首页左右栏+中地图、模块卡角标、ECharts 响应缩放事件、mock/datasources 分层。

细则见 `.cursor/rules/runtime-screen-baseline.mdc`（alwaysApply）。

## 设计图 / 截图导入

用户提供大屏截图、设计图，或提出「导入设计图」「导入图片」「截图还原」时，**必须**调用 `skills/frontend-dashboard-skills/`（经 `.cursor/skills/` 发现）：

1. `screenshot-analysis` → `docs/screenshot-spec.md`
2. `component-development` → Widget / 组件边界
3. `page-reconstruction` → 可运行 `ScreenConfig`（禁止整图当背景；视觉对齐 runtime 基准）
4. `chart-generation` → `chart.*` 与 mock 数据契约
5. `visual-acceptance` → 浏览器对照原图与 runtime 基准

编排入口：`.cursor/skills/design-image-import/SKILL.md`。Workbench「导入设计图」走 `createDesignTemplateWithAi`，提示词已嵌入同一工作流约束。
