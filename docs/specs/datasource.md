# DataSource 设计

DataSource 是 `screen-platform` 中连接外部数据与 Widget 的运行时能力。Widget 不直接请求业务接口，所有动态数据都应通过 DataSource 协议进入 Runtime，再由 Runtime 分发给 Widget。

本文档定义 DataSource 的配置协议、驱动模型、生命周期、刷新策略、转换规则和诊断要求。

## 设计目标

- 配置驱动: 数据请求、刷新、转换和绑定都通过配置表达。
- Runtime First: 数据加载由 Runtime 调度，不依赖编辑器。
- Widget 解耦: Widget 只消费解析后的数据状态。
- 插件扩展: 新数据源类型通过 DataSourceDriver 插件接入。
- 可 Mock: Mock 数据和真实数据使用同一条运行链路。
- 可诊断: 数据加载、转换、缓存和错误必须可追踪。

## 非目标

DataSource 不负责以下事情：

- 在 Widget 内部发起请求。
- 在配置中保存敏感密钥明文。
- 替代业务后端的权限判断。
- 承载复杂业务流程编排。
- 修改 Widget props 或 ScreenConfig。
- 直接控制页面跳转、弹层或交互动作。

这些能力应由 Host、Plugin、Backend、Interaction 或 Runtime 的其他模块处理。

## DataSourceConfig

DataSourceConfig 描述一个可被 Runtime 解析的数据源实例。

建议结构：

```ts
export interface DataSourceConfig<TOptions = unknown> {
  readonly id: string;
  readonly type: string;
  readonly name?: string;
  readonly version?: string;
  readonly options: TOptions;
  readonly transform?: DataTransformConfig;
  readonly refresh?: DataRefreshConfig;
  readonly cache?: DataCacheConfig;
  readonly fallback?: DataFallbackConfig;
  readonly metadata?: DataSourceMetadata;
}
```

字段要求：

- `id`: 在单个 ScreenConfig 内唯一。
- `type`: 数据源类型，例如 `static`、`http`、`plugin.mysql`。
- `name`: 面向用户和 AI 的简短名称。
- `version`: 数据源配置版本。
- `options`: 对应驱动的配置，必须有 schema。
- `transform`: 数据转换配置。
- `refresh`: 刷新策略。
- `cache`: 缓存策略。
- `fallback`: 降级数据。
- `metadata`: 非运行关键的信息。

## DataSourceDriver

DataSourceDriver 是 Runtime 执行数据源的扩展点。

建议结构：

```ts
export interface DataSourceDriver<TOptions = unknown, TResult = unknown> {
  readonly type: string;
  readonly version: string;
  readonly optionsSchema: DataSourceSchema;
  readonly setup?: (context: DataSourceDriverContext) => Promise<void> | void;
  readonly load: (
    options: TOptions,
    context: DataSourceLoadContext
  ) => Promise<DataSourceLoadResult<TResult>>;
  readonly dispose?: () => Promise<void> | void;
}
```

驱动约束：

- 必须声明 `type` 和 `optionsSchema`。
- `load` 必须返回标准化结果。
- 不得直接修改 RuntimeContext。
- 不得吞掉错误。
- 插件提供的驱动必须通过 manifest 显式声明。

## 数据状态

Runtime 分发给 Widget 的数据必须是标准状态，而不是裸数据。

建议结构：

```ts
export interface DataSourceState<TData = unknown> {
  readonly id: string;
  readonly status: "idle" | "loading" | "success" | "empty" | "error";
  readonly data?: TData;
  readonly error?: RuntimeDiagnostic;
  readonly updatedAt?: number;
  readonly stale?: boolean;
}
```

状态规则：

- `idle`: 已注册但尚未加载。
- `loading`: 正在加载。
- `success`: 加载成功且有数据。
- `empty`: 加载成功但结果为空。
- `error`: 加载或转换失败。

Widget 必须处理 `loading`、`empty` 和 `error`。

## 生命周期

DataSource 生命周期由 Runtime 管理。

```text
register driver
  -> validate config
  -> create state
  -> setup driver
  -> load
  -> transform
  -> cache
  -> notify widgets
  -> refresh
  -> dispose
```

关键约束：

- 配置未通过校验不得执行请求。
- 数据加载失败必须进入 diagnostics。
- 转换失败不能伪装成请求失败。
- 卸载 Screen 时必须释放定时器、订阅和驱动资源。

## 内置数据源类型

第一阶段建议只实现两个内置类型。

### static

静态数据源用于 Mock、示例、离线预览和测试。

```ts
export interface StaticDataSourceOptions {
  readonly data: unknown;
}
```

要求：

- 不发起网络请求。
- 与真实数据源走同一条 Runtime 分发链路。
- 可用于 Widget 独立预览。

### http

HTTP 数据源用于通用接口请求。

```ts
export interface HttpDataSourceOptions {
  readonly url: string;
  readonly method?: "GET" | "POST";
  readonly headers?: Record<string, string>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
  readonly timeoutMs?: number;
}
```

要求：

- 默认 `method` 为 `GET`。
- `timeoutMs` 必须有合理默认值。
- 鉴权 token 不应硬编码在 ScreenConfig。
- Host 或 Plugin 可以提供请求中间件注入鉴权信息。
- 请求错误、超时和非 2xx 响应必须转换为 RuntimeDiagnostic。

## 刷新策略

DataSource 可通过 refresh 配置声明刷新方式。

```ts
export interface DataRefreshConfig {
  readonly mode: "manual" | "interval" | "event";
  readonly intervalMs?: number;
  readonly eventType?: string;
  readonly immediate?: boolean;
}
```

规则：

- `manual`: 只在 Runtime 或 action 显式触发时刷新。
- `interval`: 按固定间隔刷新。
- `event`: 收到指定事件时刷新。
- `immediate`: Runtime 启动后是否立即加载。

保护机制：

- interval 必须有最小间隔限制。
- 同一数据源同一时刻只能有一个有效请求，除非驱动显式支持并发。
- 事件刷新必须防止循环触发。

## 数据转换

DataTransformConfig 用于把原始结果转为 Widget 可消费的数据。

第一阶段建议只支持声明式转换，避免执行任意脚本。

```ts
export interface DataTransformConfig {
  readonly pick?: string;
  readonly map?: Record<string, string>;
  readonly defaultValue?: unknown;
}
```

规则：

- 转换配置必须可序列化。
- 转换失败应产生 `DATA_TRANSFORM_FAILED` 诊断。
- 复杂转换应优先下沉到后端或插件驱动。
- 不允许在 ScreenConfig 中保存任意可执行代码。

## 缓存策略

缓存用于减少重复请求和提升大屏稳定性。

```ts
export interface DataCacheConfig {
  readonly enabled: boolean;
  readonly ttlMs?: number;
  readonly staleWhileRevalidate?: boolean;
}
```

规则：

- 缓存键由数据源 id、type、options 和 transform 共同决定。
- 过期缓存可以作为 stale 数据分发。
- 缓存命中和失效应可诊断。
- 敏感数据缓存策略必须由 Host 或 Plugin 明确控制。

## Fallback 数据

Fallback 用于加载失败时的降级展示。

```ts
export interface DataFallbackConfig {
  readonly enabled: boolean;
  readonly data?: unknown;
  readonly useLastSuccess?: boolean;
}
```

规则：

- `useLastSuccess` 可在刷新失败时继续使用旧数据。
- fallback 数据必须经过同样 transform。
- fallback 生效时状态应标记 `stale` 或产生 warning。

## Widget 绑定

Widget 通过 `dataSourceRef` 引用 DataSource。

```ts
export interface WidgetInstanceConfig<TProps = unknown> {
  readonly dataSourceRef?: string;
  readonly props: TProps;
}
```

绑定规则：

- Widget 不知道数据源实现类型。
- Runtime 负责把 DataSourceState 分发给 Widget。
- Widget 的 `dataSchema` 用于校验最终输入数据。
- 一个 DataSource 可以被多个 Widget 复用。
- 一个 Widget 第一阶段只绑定一个主数据源。

多数据源绑定可以作为后续能力，通过显式协议扩展。

## 事件集成

DataSource 应通过 Runtime 事件系统暴露状态变化。

建议事件：

- `data.loading`
- `data.loaded`
- `data.empty`
- `data.error`
- `data.refreshed`
- `data.stale`

事件 payload 必须包含：

- dataSource id。
- status。
- updatedAt。
- error code，可选。

事件可触发 InteractionConfig，例如刷新其他数据源或更新过滤条件。

## 安全边界

数据源配置可能涉及外部系统，必须避免把敏感信息固化进 ScreenConfig。

要求：

- 不在配置中保存密码、私钥、长期 token。
- Host 或 Plugin 负责注入运行环境凭据。
- HTTP headers 中的敏感字段应支持脱敏日志。
- 诊断信息不得泄漏完整 token、cookie 或密钥。
- 插件数据源必须声明需要的外部能力。

## 错误与诊断

DataSource 错误必须标准化。

建议错误码：

- `DATA_SOURCE_NOT_FOUND`
- `DATA_SOURCE_CONFIG_INVALID`
- `DATA_SOURCE_DRIVER_MISSING`
- `DATA_SOURCE_LOAD_FAILED`
- `DATA_SOURCE_TIMEOUT`
- `DATA_SOURCE_TRANSFORM_FAILED`
- `DATA_SOURCE_EMPTY`
- `DATA_SOURCE_DISPOSE_FAILED`

诊断必须包含：

- dataSource id。
- dataSource type。
- 错误码。
- 可读消息。
- 配置路径或执行阶段。

## AI 友好要求

为了便于 AI 生成和修改数据源配置，每个 DataSourceDriver 应提供：

- type 说明。
- options schema。
- 最小配置示例。
- 成功响应示例。
- 错误示例。
- 是否支持 refresh、cache、fallback。

AI 生成配置时应优先使用 `static` 数据源，确认 Widget 数据结构后再替换为 `http` 或插件数据源。

## 测试要求

DataSource 相关能力至少覆盖：

- config schema 校验失败。
- static 数据源成功。
- http 数据源成功。
- http 超时。
- http 非 2xx 响应。
- transform 成功。
- transform 失败。
- empty 状态。
- fallback 生效。
- interval 刷新。
- dispose 清理。

测试应基于 Runtime 输入配置和 DataSourceState 输出，不依赖编辑器。

## 最小可运行目标

第一阶段 DataSource 只需要完成最小闭环：

1. 定义 DataSourceConfig。
2. 实现 static driver。
3. 注册 DataSourceRegistry。
4. 将 static 数据分发给 Widget。
5. 支持 `loading`、`success`、`empty`、`error` 状态。
6. 在加载失败时输出 RuntimeDiagnostic。

完成该闭环后，再实现 HTTP、refresh、cache、fallback 和插件数据源。
