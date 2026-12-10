# ScreenConfig 规范

ScreenConfig 是 `screen-platform` 最核心的配置协议。Runtime 只消费 ScreenConfig，Editor、AI、Admin 和 Plugin 都应围绕 ScreenConfig 生产、校验、迁移或扩展能力。

ScreenConfig 必须可序列化、可校验、可迁移、可回放。

## 设计目标

- 用配置完整描述一个大屏的运行输入。
- Runtime 可以独立消费配置并完成渲染。
- Widget、DataSource、Theme、Plugin 和 Interaction 都有明确配置边界。
- 所有字段都有稳定类型、默认值策略和迁移策略。
- AI 可以生成最小可运行配置。

## 顶层结构

建议结构：

```ts
export interface ScreenConfig {
  readonly schemaVersion: string;
  readonly id: string;
  readonly name: string;
  readonly viewport: ViewportConfig;
  readonly theme: ThemeConfig;
  readonly plugins?: readonly PluginInstanceConfig[];
  readonly dataSources: readonly DataSourceConfig[];
  readonly widgets: readonly WidgetInstanceConfig[];
  readonly interactions: readonly InteractionConfig[];
  readonly publish?: PublishConfig;
  readonly metadata: ScreenMetadata;
}
```

字段说明：

- `schemaVersion`: ScreenConfig 协议版本，必填。
- `id`: 大屏唯一标识，必填。
- `name`: 大屏名称，必填。
- `viewport`: 画布尺寸和适配策略，必填。
- `theme`: 主题配置，必填，可使用默认主题。
- `plugins`: 当前大屏启用的插件实例。
- `dataSources`: 当前大屏使用的数据源。
- `widgets`: 当前大屏上的 Widget 实例。
- `interactions`: 事件到动作的声明式映射。
- `publish`: 发布相关配置。
- `metadata`: 非运行关键元信息。

## ViewportConfig

ViewportConfig 描述大屏画布和适配策略。

```ts
export interface ViewportConfig {
  readonly width: number;
  readonly height: number;
  readonly scaleMode: "fit" | "fill" | "stretch" | "none";
  readonly background?: ViewportBackgroundConfig;
}
```

约束：

- `width` 和 `height` 必须为正数。
- `scaleMode` 必须显式声明。
- 背景只描述画布背景，不承载主题 token 定义。

## Widgets

`widgets` 是 WidgetInstanceConfig 数组。

约束：

- `id` 在当前 ScreenConfig 内唯一。
- `type` 必须可由 Runtime 的 WidgetRegistry 解析。
- `props` 必须符合 WidgetManifest 的 `propsSchema`。
- `layout` 必须只描述位置、尺寸、层级和响应式规则。
- Widget 不能直接保存数据源实现，只能引用 `dataSourceRef`。

## DataSources

`dataSources` 是 DataSourceConfig 数组。

约束：

- `id` 在当前 ScreenConfig 内唯一。
- `type` 必须可由 DataSourceRegistry 解析。
- `options` 必须符合对应 DataSourceDriver 的 schema。
- 敏感凭据不能保存在 ScreenConfig。
- Mock 数据和真实数据源必须走同一条 Runtime 链路。

## Theme

`theme` 描述当前大屏使用的主题 token、覆盖和继承关系。

约束：

- 必须可序列化。
- 必须能在缺失局部 token 时回退到默认主题。
- Widget props 应引用 token，而不是硬编码全局视觉值。
- 插件可以扩展 token，但必须声明命名空间。

## Plugins

`plugins` 描述当前大屏启用的插件实例。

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

- 插件必须先通过 manifest 声明能力，再被 ScreenConfig 启用。
- `options` 必须符合插件配置 schema。
- 插件失败应进入 Runtime diagnostics。
- 禁用插件时，其提供的能力不得被静默使用。

## Interactions

InteractionConfig 描述事件到动作的映射。

```ts
export interface InteractionConfig<TWhen = unknown, TPayload = unknown> {
  readonly id: string;
  readonly source: InteractionSourceConfig;
  readonly eventType: string;
  readonly when?: TWhen;
  readonly action: ActionConfig<TPayload>;
}
```

约束：

- 事件和动作都必须可序列化。
- Widget 之间不能直接互相调用。
- Runtime 必须防止循环触发。
- action 失败必须可诊断。

## Metadata

Metadata 只保存非运行关键元信息。

```ts
export interface ScreenMetadata {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly createdBy?: string;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly design?: DesignReference;
}

export interface DesignReference {
  readonly assetId: string;
  readonly width: number;
  readonly height: number;
}
```

约束：

- Runtime 不应依赖 metadata 完成渲染。
- metadata 缺失不得导致启动失败。
- `design` 只记录设计图资源标识和尺寸。运行时不读取图片。

## 校验规则

ScreenConfig 进入 Runtime 前必须完成：

1. 基础 JSON 解析。
2. 顶层 schema 校验。
3. `schemaVersion` 兼容性检查。
4. 迁移到当前版本。
5. 迁移后再次校验。
6. 引用完整性检查。

引用完整性至少包括：

- Widget 引用的 `dataSourceRef` 存在。
- Widget `type` 可解析。
- DataSource `type` 可解析。
- Plugin `pluginId` 可解析。
- Interaction 引用的事件源存在。
- Theme token 引用可解析或有默认值。

## 最小可运行配置

最小 ScreenConfig 应包含：

```text
schemaVersion
id
name
viewport
theme
dataSources: static
widgets: builtin.text
interactions: []
metadata
```

第一阶段应优先保证最小配置可以被 Runtime 渲染、诊断和回放。
