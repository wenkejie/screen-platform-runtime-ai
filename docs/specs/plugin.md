# Plugin 规范

Plugin 是 `screen-platform` 的扩展机制。平台核心只提供协议、注册、生命周期和能力发现；新能力应优先通过 Plugin 接入，而不是修改核心流程。

## 设计目标

- 让 Widget、DataSource、Theme、Action、Editor Panel 等能力可扩展。
- 通过 manifest 显式声明插件能力和兼容范围。
- 插件配置可校验、可迁移、可诊断。
- 插件失败不会导致 Runtime 静默失效。

## PluginManifest

建议结构：

```ts
export interface PluginManifest<TOptions = unknown> {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly compatibility: PluginCompatibility;
  readonly optionsSchema?: PluginSchema;
  readonly capabilities: readonly PluginCapability[];
  readonly dependencies?: readonly PluginDependency[];
}
```

字段要求：

- `id`: 全局稳定标识。
- `version`: 插件版本。
- `compatibility`: 兼容的平台、Runtime 和协议版本。
- `optionsSchema`: 插件实例配置 schema。
- `capabilities`: 插件提供的能力。
- `dependencies`: 插件依赖。

## PluginCapability

插件能力必须显式声明。

建议能力类型：

- `widget`: 注册 WidgetManifest。
- `dataSource`: 注册 DataSourceDriver。
- `action`: 注册 ActionHandler。
- `theme`: 注册 ThemeResolver 或 theme token 扩展。
- `runtimeMiddleware`: 扩展 Runtime 生命周期。
- `editorPanel`: 扩展编辑器面板。
- `diagnosticsReporter`: 扩展诊断上报。

插件不能声明一个能力，却在运行时隐式提供另一个能力。

## PluginInstanceConfig

ScreenConfig 通过插件实例启用插件。

```ts
export interface PluginInstanceConfig<TOptions = unknown> {
  readonly id: string;
  readonly pluginId: string;
  readonly version?: string;
  readonly enabled: boolean;
  readonly options?: TOptions;
}
```

约束：

- `pluginId` 必须能解析到 PluginManifest。
- `options` 必须符合 `optionsSchema`。
- `enabled: false` 时插件能力不得被加载。
- 插件实例错误必须进入 diagnostics。

## 生命周期

插件生命周期由 Runtime 或 Editor Host 调度。

```text
load manifest
  -> validate manifest
  -> check compatibility
  -> validate instance options
  -> register capabilities
  -> setup
  -> ready
  -> dispose
```

约束：

- 插件不能绕过 schema 校验。
- 插件不能修改核心协议。
- 插件不能静默覆盖内置能力。
- 插件卸载必须释放订阅、定时器和外部资源。

## 能力隔离

插件只能访问与其能力匹配的受限 API。

示例：

- Widget 插件只能注册 WidgetManifest 和组件实现。
- DataSource 插件只能注册 DataSourceDriver。
- Theme 插件只能注册 token 扩展或 resolver。
- Runtime middleware 必须明确声明可拦截的阶段。

跨插件通信必须通过 Runtime 事件、Action 或明确的公共协议完成。

## 冲突处理

当插件能力冲突时，Runtime 必须可诊断。

冲突场景：

- 相同 Widget type 重复注册。
- 相同 DataSource type 重复注册。
- 相同 Action type 重复注册。
- Theme token 命名空间冲突。

默认策略应拒绝冲突并输出 diagnostics。允许覆盖时必须显式配置。

## 测试要求

插件系统至少覆盖：

- manifest 校验失败。
- 兼容性失败。
- options 校验失败。
- 能力注册成功。
- 能力冲突。
- setup 失败。
- dispose 清理。

测试应基于 manifest、instance config 和 Runtime diagnostics。
