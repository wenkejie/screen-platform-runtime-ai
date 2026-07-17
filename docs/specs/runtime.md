# Runtime 设计

`screen-platform` 的 Runtime 是平台最重要的稳定边界。编辑器、管理端、AI 生成器和发布系统都可以变化，但 Runtime 必须能够长期、独立、可靠地消费配置并完成渲染。

本文档定义 Runtime 的职责、边界、生命周期和扩展协议。

## 设计目标

- 独立运行: Runtime 不依赖编辑器内部状态或管理端上下文。
- 配置驱动: Runtime 只消费经过校验和迁移后的配置。
- Widget 优先: Runtime 通过 Widget 注册表解析和渲染页面。
- 插件扩展: Runtime 能力通过插件声明和生命周期接入。
- 可测试: Runtime 行为可回放、可断言、可 Mock。
- TypeScript strict: Runtime 公共 API 必须有明确类型边界。

## 技术边界

- Runtime Core 不依赖 Vue、Pinia、Vite 或 DOM。
- `runtime-vue` 是首个官方渲染适配层。
- Host App 可以使用 Vue 3、Vite 和 Pinia。
- Runtime 协议测试默认使用 Vitest。
- 配置 schema 可用 zod 定义开发期类型，并用 ajv 执行 JSON Schema 运行时校验。

## 非目标

Runtime 不负责以下事情：

- 编辑器拖拽、选中、吸附、辅助线和属性面板。
- 项目管理、资源管理、用户管理和权限配置界面。
- 业务接口的私有鉴权流程。
- Widget 的业务实现细节。
- 将不合法配置“猜测修复”为可运行配置。

这些能力应由编辑器、管理端、插件或上层 Host 应用处理。

## 分层结构

Runtime 建议分为四层。

```text
Host App
  -> Adapter Layer
  -> Runtime Core
  -> Protocol Layer
```

### Protocol Layer

负责定义运行时可消费的稳定协议。

职责：

- ScreenConfig 类型。
- WidgetManifest 类型。
- PluginManifest 类型。
- DataSourceConfig 类型。
- InteractionConfig 类型。
- ThemeConfig 类型。
- schema 校验。
- schemaVersion 迁移。

协议层不依赖 UI 框架，也不依赖具体运行环境。

### Runtime Core

负责与 UI 框架无关的运行时能力。

职责：

- 创建 RuntimeContext。
- 管理生命周期。
- 维护 WidgetRegistry。
- 维护 PluginRegistry。
- 维护 DataSourceRegistry。
- 管理事件总线。
- 调度数据刷新。
- 处理配置校验结果和运行时错误。

Runtime Core 不直接渲染 DOM，也不导入 Vue、Canvas 或其他框架。

### Adapter Layer

负责把 Runtime Core 映射到具体渲染技术。

首个适配层建议为 `runtime-vue`。

职责：

- 将 WidgetManifest 绑定到 Vue Component。
- 将 RuntimeContext 暴露为 Vue 注入上下文。
- 渲染 Screen、Layer 和 WidgetInstance。
- 接入 Vue 错误处理。
- 把运行时事件转为组件 props 或 hooks。

### Host App

负责承载 Runtime。

常见 Host：

- 发布页。
- 预览页。
- 嵌入式 iframe。
- 本地开发沙箱。
- 自动化截图或测试环境。

Host 可以提供外部能力，例如配置加载、鉴权 token、环境变量和日志上报，但不能改变 Runtime 协议。

## 启动流程

Runtime 启动必须按固定顺序执行。

```text
input config
  -> parse
  -> validate schema
  -> migrate schemaVersion
  -> validate migrated config
  -> create RuntimeContext
  -> load plugins
  -> register widgets
  -> initialize data sources
  -> apply theme
  -> render screen
  -> emit screen.ready
```

关键约束：

- 未通过校验的配置不得进入渲染阶段。
- 迁移前后的配置都应可以输出诊断信息。
- 插件加载失败不能导致错误被吞掉。
- Widget 缺失时应进入可诊断降级态，而不是静默空白。

## RuntimeContext

RuntimeContext 是运行时内部共享上下文。

建议包含：

```ts
export interface RuntimeContext {
  readonly screen: RuntimeScreenState;
  readonly widgets: WidgetRegistry;
  readonly plugins: PluginRegistry;
  readonly dataSources: DataSourceRegistry;
  readonly events: RuntimeEventBus;
  readonly theme: RuntimeTheme;
  readonly logger: RuntimeLogger;
  readonly diagnostics: RuntimeDiagnostics;
}
```

约束：

- Context 对 Widget 暴露的能力必须是受限 API。
- Widget 不应拿到完整可变 RuntimeContext。
- 公共 API 优先使用只读结构和显式方法。
- 状态修改必须通过明确 action、event 或 registry 方法完成。

## Widget 解析

Runtime 渲染 WidgetInstance 时，需要完成以下步骤：

1. 根据 `widget.type` 查找 WidgetManifest。
2. 校验 `widget.props` 是否符合 `propsSchema`。
3. 根据 `widget.dataSourceRef` 获取数据。
4. 将 props、data、theme、runtime API 传入适配层组件。
5. 捕获渲染错误并上报 diagnostics。

Widget 缺失或版本不兼容时，Runtime 应渲染诊断占位组件。

诊断占位组件至少展示：

- Widget type。
- Widget id。
- 错误码。
- 简短错误信息。

## 数据源运行

数据源是 Runtime 的一等能力，但 Widget 不应直接请求远程接口。

数据源生命周期：

```text
register
  -> initialize
  -> load
  -> transform
  -> cache
  -> notify consumers
  -> refresh or dispose
```

数据源必须支持：

- 静态 Mock 数据。
- HTTP 数据。
- 插件提供的数据源。
- 手动刷新。
- 定时刷新。
- 错误态和空态。

数据源输出必须是可序列化数据。需要复杂对象时，应由 Adapter 或 Widget 在本地派生。

## 事件系统

Runtime 内部使用事件总线连接 Widget、数据源、交互和插件。

事件必须可序列化。

```ts
export interface RuntimeEvent<TPayload = unknown> {
  type: string;
  source: RuntimeEventSource;
  payload: TPayload;
  timestamp: number;
}
```

事件命名建议：

- `screen.ready`
- `screen.error`
- `widget.mount`
- `widget.unmount`
- `widget.click`
- `widget.valueChange`
- `data.loading`
- `data.loaded`
- `data.error`
- `plugin.ready`
- `plugin.error`

事件处理规则：

- Widget 发事件，不直接调用其他 Widget。
- InteractionConfig 将事件映射为 action。
- action 执行结果应可诊断。
- 循环触发必须有保护机制。

## 插件接入

Runtime 插件用于扩展运行时能力。

插件可提供：

- WidgetManifest。
- DataSourceDriver。
- ActionHandler。
- ThemeResolver。
- Runtime middleware。
- Diagnostics reporter。

插件生命周期：

```text
load
  -> validate manifest
  -> check compatibility
  -> register capabilities
  -> setup
  -> ready
  -> dispose
```

插件约束：

- 插件不能修改核心协议。
- 插件不能绕过 schema 校验。
- 插件能力必须通过 manifest 显式声明。
- 插件失败必须进入 diagnostics。

## 错误与诊断

Runtime 错误应标准化。

```ts
export interface RuntimeDiagnostic {
  code: string;
  level: "info" | "warning" | "error" | "fatal";
  message: string;
  path?: string;
  source?: string;
  cause?: unknown;
}
```

错误等级：

- `info`: 不影响运行的提示。
- `warning`: 可降级继续运行的问题。
- `error`: 局部能力失败。
- `fatal`: Runtime 无法继续启动或渲染。

Runtime 不应只抛出裸 Error。对外错误必须包含错误码、可读信息和定位路径。

## 降级策略

Runtime 必须避免不可诊断的空白页。

建议降级方式：

- 配置非法: 显示 fatal diagnostics。
- Widget 缺失: 显示 Widget 占位诊断。
- 数据源失败: Widget 接收错误态并渲染空态或错误态。
- 插件失败: 禁用该插件能力并记录 diagnostics。
- 主题缺失: 使用默认主题 token。

降级策略必须可测试。

## 性能边界

Runtime 首要目标是稳定，其次是性能。

性能策略：

- Widget 按实例粒度更新。
- 数据源刷新应避免全屏重渲染。
- 主题 token 应预解析。
- 事件处理应避免无限循环。
- 大屏配置应支持按需加载大型资源。
- Host App 可按场景启用预加载和缓存。

## 测试要求

Runtime 相关能力至少覆盖以下测试：

- 配置校验失败。
- schemaVersion 迁移。
- Widget 注册和缺失。
- 数据源成功、空态、错误态。
- 事件到 action 的映射。
- 插件兼容性检查。
- fatal error 降级页。

测试应优先基于配置输入和运行时输出，不依赖编辑器。

## 最小可运行目标

第一版 Runtime 应只实现必要闭环：

1. 读取一个 Mock ScreenConfig。
2. 校验 schemaVersion。
3. 注册一个基础 Widget。
4. 渲染 Widget。
5. 支持一个静态数据源。
6. 发出 `screen.ready`。
7. 在 Widget 缺失时显示诊断占位。

完成该闭环后，再扩展编辑器和更多插件能力。
