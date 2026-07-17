# 架构设计

`screen-platform` 是一个面向大屏、看板、可视化编排与运行的工程化平台。平台以配置协议为核心，以运行时为第一交付目标，以 Widget 和插件作为扩展单元。

本文档定义项目的长期架构基线。任何实现如果偏离本文档和 `AGENTS.md`，都必须在变更说明中解释原因。

## 架构目标

- 通过配置描述页面、组件、数据、交互、主题和发布形态。
- 运行时可独立消费配置并完成渲染，不依赖编辑器内部状态。
- Widget 可独立开发、预览、测试、注册和复用。
- 新能力通过插件接入，核心保持稳定和最小化。
- 类型、协议、示例和文档对 AI 与人类开发者都友好。
- 所有 TypeScript 代码默认工作在 strict 模式下。

## 技术栈基线

项目基础技术栈：

- Vue 3: 前端应用、Runtime Vue 适配层和 Widget 组件实现。
- Vite: 应用开发、构建和预览。
- Pinia: 编辑器、管理端等 Host App 的状态管理。
- Vitest: 单元测试、协议测试和 Runtime 行为测试。
- zod: TypeScript 侧 schema 定义和类型推导。
- ajv: JSON Schema 运行时校验和外部配置校验。
- TypeScript strict: 类型系统基线。

Runtime Core 必须保持 UI 框架无关，不得导入 Vue、Pinia 或 Vite。Vue 相关实现只允许存在于 `runtime-vue`、Widget 组件实现和具体 Host App 中。

## 核心原则

### Configuration Driven

平台的主要产物是可序列化、可校验、可迁移的配置。

配置至少覆盖：

- Screen: 大屏页面的整体结构。
- Layout: 画布、图层、位置、尺寸、响应式策略。
- Widget: 组件类型、属性、数据绑定和事件。
- DataSource: 数据源、请求参数、刷新策略和数据转换。
- Theme: 颜色、字体、间距、背景和视觉 token。
- Interaction: 点击、联动、跳转、过滤和自定义事件。
- Publish: 发布环境、访问控制、版本和回滚信息。

配置必须有对应 TypeScript 类型。进入运行时前，关键配置必须经过校验。

### Runtime First

运行时是平台最重要的稳定边界。编辑器、管理端和 AI 生成流程都只是生产配置的方式。

运行时职责：

- 加载并校验 Screen 配置。
- 注册并解析 Widget。
- 解析数据源并驱动数据刷新。
- 执行布局、主题和交互协议。
- 暴露可测试、可回放的生命周期。

运行时不负责：

- 编辑器拖拽交互。
- 后台管理流程。
- 业务项目的私有接口细节。
- 依赖某个具体页面保存状态。

### Widget First

Widget 是平台最小可复用能力单元。

每个 Widget 必须声明：

- `type`: 全局稳定的组件类型标识。
- `version`: 组件协议版本。
- `propsSchema`: 属性配置协议。
- `dataSchema`: 输入数据协议。
- `events`: 可发出的事件。
- `slots`: 可选的组合扩展点。
- `defaults`: 可用于快速创建和 AI 生成的默认配置。

Widget 不应直接读取平台全局状态，也不应绑定具体业务接口。业务差异应通过配置、数据源或插件能力注入。

### Plugin Architecture

插件用于扩展平台能力，而不是绕过核心架构。

插件可扩展：

- Widget 注册。
- 数据源类型。
- 主题 token。
- 编辑器面板。
- 运行时能力。
- 发布适配器。
- 权限适配器。

插件必须声明：

- 插件标识和版本。
- 兼容的平台版本范围。
- 提供的能力。
- 配置 schema。
- 依赖关系。
- 生命周期入口。

核心平台只维护插件注册、能力发现、生命周期调度和协议校验。

## 推荐目录边界

当前仓库采用 monorepo 形态。

```text
apps/
  editor/          # 大屏编辑器，负责生产配置
  runtime/         # 独立渲染应用，负责消费配置
  admin/           # 管理端，负责项目、资源、发布和权限

packages/
  protocol/        # 配置协议、公共类型、schema 和版本迁移
  runtime-core/    # 与 UI 框架无关的运行时核心
  runtime-vue/     # Vue 渲染适配层
  widget-engine/   # Widget 注册、解析和运行引擎
  chart-engine/    # 图表类 Widget 通用引擎
  datasource-engine/ # 数据源驱动、刷新和转换引擎
  mock-server/     # Mock 数据和本地联调服务
  widget-sdk/      # Widget 开发 SDK
  plugin-sdk/      # 插件开发 SDK
  theme/           # 主题 token 和主题解析

shared/
  # 小型通用工具，避免承载业务语义

docs/
  specs/           # 具体协议文档

mock/
  screens/         # 示例大屏配置
  data/            # 示例接口响应

scripts/
  build, check, release, migrate 等自动化脚本
```

这些目录是目标边界。实际创建时应随功能逐步落地，避免空包泛滥。

## 配置模型

Screen 配置是运行时入口。建议结构如下：

```ts
export interface ScreenConfig {
  schemaVersion: string;
  id: string;
  name: string;
  viewport: ViewportConfig;
  theme: ThemeConfig;
  dataSources: DataSourceConfig[];
  widgets: WidgetInstanceConfig[];
  interactions: InteractionConfig[];
  metadata: ScreenMetadata;
}
```

配置演进规则：

- `schemaVersion` 必须显式存在。
- 破坏性变更必须提供迁移函数。
- 新字段应尽量提供默认值。
- 运行时必须能拒绝不兼容配置，并给出可诊断错误。
- AI 生成配置时应优先生成最小可运行配置。

## 运行时分层

运行时建议分为四层：

1. Protocol Layer: 类型、schema、迁移和校验。
2. Core Layer: 配置加载、生命周期、注册表、事件总线和数据调度。
3. Adapter Layer: Vue、Canvas 或其他渲染技术的适配。
4. Host Layer: 具体应用壳，例如预览、发布页、嵌入页。

Core Layer 不应依赖具体 UI 框架。UI 框架相关能力应放在 Adapter Layer。

## 数据流

基础数据流：

```text
ScreenConfig
  -> validate
  -> migrate
  -> create runtime context
  -> resolve plugins
  -> register widgets
  -> resolve data sources
  -> render widgets
  -> handle events and refresh
```

数据源应通过统一协议进入 Widget：

- Widget 只消费声明后的输入数据。
- 数据转换应优先放在数据源配置或数据管道中。
- 运行时负责刷新、缓存、错误态和降级策略。
- Mock 数据必须能替代真实数据源进入同一条链路。

## 事件与交互

Widget 之间不直接互相调用。交互通过事件和动作协议表达。

事件示例：

- `widget.click`
- `widget.valueChange`
- `data.loaded`
- `screen.ready`

动作示例：

- 设置过滤条件。
- 刷新数据源。
- 跳转页面。
- 打开弹层。
- 调用插件能力。

所有事件和动作都应可序列化，方便保存、回放、测试和 AI 生成。

## 类型与校验

TypeScript 类型是开发期契约，schema 是运行时契约。二者必须保持一致。

要求：

- 公共协议必须导出 TypeScript 类型。
- 运行时入口必须做 schema 校验。
- 禁止在公共协议中使用无边界的 `any`。
- 对外暴露的错误应包含错误码、路径和可读消息。

## AI 友好要求

为了让 AI 能稳定参与开发，平台需要保持显式、可检索、可验证。

- 每个协议包应有 README 或 specs 文档。
- 每个核心配置类型应有最小示例。
- Widget 示例应包含默认 props、Mock 数据和预期渲染说明。
- 插件示例应包含 manifest、注册入口和能力声明。
- 复杂决策应记录在文档中，而不是只存在于代码隐式约定里。

## 初始实施顺序

建议按以下顺序推进：

1. `shared`: 先建立公共工具、类型和基础约定。
2. `runtime`: 再建立运行时核心与 Vue 适配边界。
3. `widget-engine`: 建立 Widget 协议、注册和渲染引擎。
4. `chart-engine`: 建立图表类 Widget 的通用引擎。
5. `datasource-engine`: 建立数据源驱动、刷新和转换引擎。
6. `mock-server`: 建立 Mock 数据与本地联调服务。
7. 第一个 Widget: 落地一个完整可用的基础 Widget。
8. 第一个页面: 用首个 Widget 组成首个可运行页面。

这个顺序刻意先基础能力、后交付物，符合 Runtime First 和 Widget First。
