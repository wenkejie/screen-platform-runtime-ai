# Widget 设计

Widget 是 `screen-platform` 的核心扩展单元。平台的大屏能力应通过可注册、可配置、可测试、可复用的 Widget 组合出来，而不是把业务逻辑硬编码进页面或运行时。

本文档定义 Widget 的协议、边界、生命周期和开发要求。

## 设计目标

- 可配置: Widget 的行为由 props、data 和 slots 决定。
- 可注册: Widget 通过 manifest 接入 Runtime。
- 可复用: Widget 不绑定具体页面、项目或业务接口。
- 可隔离: Widget 不能直接修改其他 Widget 或全局运行时状态。
- 可测试: Widget 可使用 Mock 数据独立预览和测试。
- AI 友好: Widget 声明应足够清晰，方便 AI 生成实例配置。

## 非目标

Widget 不负责以下事情：

- 直接请求业务接口。
- 管理全局状态。
- 决定页面布局系统。
- 修改 ScreenConfig。
- 加载或控制插件生命周期。
- 处理编辑器选中、拖拽和属性面板状态。

这些能力应分别由 DataSource、Runtime、Editor 或 Plugin 处理。

## Widget Manifest

每个 Widget 必须声明 WidgetManifest。Manifest 是 Runtime、Editor、Plugin 和 AI 共同理解 Widget 的入口。

建议结构：

```ts
export interface WidgetManifest<
  TProps extends Record<string, unknown> = Record<string, unknown>,
  TData = unknown
> {
  readonly type: string;
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly propsSchema: WidgetSchema;
  readonly dataSchema?: WidgetSchema;
  readonly events?: readonly WidgetEventDefinition[];
  readonly slots?: readonly WidgetSlotDefinition[];
  readonly defaults: WidgetDefaults<TProps>;
  readonly capabilities?: readonly WidgetCapability[];
  readonly compatibility: WidgetCompatibility;
}
```

字段要求：

- `type`: 全局稳定标识，建议使用命名空间格式，例如 `builtin.text`、`chart.line`。
- `name`: 面向用户和 AI 的简短名称。
- `version`: Widget 协议版本，必须可比较。
- `description`: 描述 Widget 用途，不写营销文案。
- `propsSchema`: 属性配置 schema，必填。
- `dataSchema`: 输入数据 schema，数据驱动 Widget 必填。
- `events`: Widget 可发出的事件。
- `slots`: Widget 可接收的子内容区域。
- `defaults`: 创建实例时的默认配置。
- `capabilities`: 可选能力声明，例如 `data-bound`、`interactive`、`container`。
- `compatibility`: 兼容的平台、运行时和协议版本。

## Widget Instance

WidgetManifest 描述组件能力，WidgetInstanceConfig 描述页面上的一次使用。

建议结构：

```ts
export interface WidgetInstanceConfig<TProps = unknown> {
  readonly id: string;
  readonly type: string;
  readonly version?: string;
  readonly name?: string;
  readonly layout: WidgetLayoutConfig;
  readonly props: TProps;
  readonly dataSourceRef?: string;
  readonly interactions?: readonly WidgetInteractionConfig[];
  readonly visibility?: WidgetVisibilityConfig;
  readonly metadata?: WidgetMetadata;
}
```

实例约束：

- `id` 在单个 ScreenConfig 内必须唯一。
- `type` 必须能在 WidgetRegistry 中解析。
- `props` 必须符合对应 Widget 的 `propsSchema`。
- `layout` 只描述布局，不承载业务语义。
- `dataSourceRef` 只引用数据源，不包含请求实现。
- `metadata` 只存放非运行关键的信息。

## Layout

`layout` 使用视口像素，原点在画布左上角。设计图以后按同一坐标系贴区块。

```ts
export interface WidgetLayoutConfig {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
}
```

约束：

- `width` 和 `height` 必须为正数。
- `x` 和 `y` 必须是有限数字，允许为 0 或负数。
- `zIndex` 只决定叠放顺序，不承载业务语义。

## Props 协议

Props 是 Widget 的静态配置输入。

要求：

- 必须可序列化。
- 必须有 schema。
- 必须有默认值。
- 不应包含函数、类实例、DOM 节点或运行时对象。
- 不应包含业务接口实现细节。

推荐 props 分类：

- Content: 文本、标题、单位、图例等。
- Style: 颜色、字体、尺寸、边框等。
- Behavior: 动画、轮播、排序、过滤等。
- Mapping: 数据字段映射。

示例：

```ts
export interface TextWidgetProps {
  readonly text: string;
  readonly align: "left" | "center" | "right";
  readonly colorToken: string;
  readonly fontSize: number;
}
```

## Data 协议

Data 是 Widget 的动态输入，由 Runtime 的数据源系统提供。

要求：

- Widget 只消费已经解析后的数据。
- Widget 不直接发起 HTTP 请求。
- Widget 必须定义自己期望的数据形状。
- 数据为空、加载中、错误时必须有明确 UI 状态。
- 数据字段映射应通过 props 表达。

数据状态建议：

```ts
export interface WidgetDataState<TData> {
  readonly status: "idle" | "loading" | "success" | "empty" | "error";
  readonly data?: TData;
  readonly error?: RuntimeDiagnostic;
  readonly updatedAt?: number;
}
```

Widget 必须能处理 `loading`、`empty` 和 `error`。

## Events 协议

Widget 通过事件表达用户行为或内部状态变化。

事件要求：

- 事件名稳定。
- payload 可序列化。
- payload 有类型和 schema。
- 不直接调用其他 Widget。
- 不直接执行跨页面副作用。

示例：

```ts
export interface WidgetEventDefinition<TPayload = unknown> {
  readonly type: string;
  readonly description?: string;
  readonly payloadSchema?: WidgetSchema;
}
```

常见事件：

- `widget.click`
- `widget.hover`
- `widget.valueChange`
- `widget.ready`
- `widget.error`

跨 Widget 联动应由 Runtime 的 InteractionConfig 将事件映射为 action。

## Slots 协议

Slots 用于容器类 Widget 组合其他 Widget。

要求：

- Slot 必须显式声明名称和约束。
- 容器 Widget 不能任意修改子 Widget 配置。
- Slot 布局策略必须可配置。
- 子 Widget 仍由 Runtime 按普通 Widget 解析。

示例：

```ts
export interface WidgetSlotDefinition {
  readonly name: string;
  readonly accepts?: readonly string[];
  readonly minItems?: number;
  readonly maxItems?: number;
}
```

第一阶段可以不实现复杂 Slots，但协议需要预留。

## 生命周期

Widget 生命周期由 Runtime 和 Adapter 共同管理。

建议生命周期：

```text
resolve manifest
  -> validate props
  -> bind data
  -> mount
  -> update props or data
  -> emit events
  -> unmount
```

生命周期约束：

- Widget 初始化不得依赖编辑器。
- Widget 卸载时必须释放定时器、订阅和外部资源。
- Widget 渲染错误必须被 Adapter 捕获并转为 diagnostics。
- Widget 不应在 mount 阶段修改 ScreenConfig。

## Widget Registry

Runtime 通过 WidgetRegistry 管理 Widget。

职责：

- 注册 WidgetManifest。
- 根据 `type` 和版本解析 Widget。
- 防止重复注册冲突。
- 返回缺失或不兼容诊断。
- 支持插件注册 Widget。

注册规则：

- 同一个 `type` 的同一个版本只能注册一次。
- 内置 Widget 使用 `builtin.*` 命名空间。
- 插件 Widget 使用插件命名空间，例如 `pluginName.widgetName`。
- 覆盖内置 Widget 必须通过明确的 override 策略，不能静默替换。

## Editor 集成

Editor 是 Widget 配置的生产者，不是 Widget 运行的前提。

Editor 可基于 WidgetManifest 生成：

- 组件面板。
- 属性表单。
- 数据绑定面板。
- 事件配置面板。
- 默认实例。
- AI 生成提示上下文。

Editor 不应维护一套独立于 Manifest 的 Widget 元信息。Manifest 是唯一事实来源。

## AI 生成约束

为了让 AI 能稳定生成 Widget 配置，每个 Widget 应提供：

- 简短 description。
- 明确 propsSchema。
- 默认 props。
- 一份最小实例配置。
- 一份 Mock 数据。
- 常见使用场景说明。
- 不支持的场景说明。

AI 生成实例时应优先生成最小可运行配置，再逐步增加样式和交互。

## 样式与主题

Widget 样式应优先使用 Theme token，而不是硬编码颜色。

要求：

- 公共颜色、字体、间距、阴影应从 theme 获取。
- props 中可引用 token。
- Widget 可以有局部样式 props，但不能破坏全局主题。
- 默认样式必须在无主题配置时可运行。

## 版本与兼容

Widget 版本变化必须明确。

兼容规则：

- patch: 修复实现，不改变 props/data/events 协议。
- minor: 增加可选字段或新能力，旧配置继续可用。
- major: 破坏协议，需要迁移策略。

破坏性变更必须提供：

- 变更说明。
- 迁移函数或迁移文档。
- 旧配置失败时的诊断信息。

## 测试要求

每个非临时 Widget 至少应覆盖：

- 默认 props 可渲染。
- props schema 校验失败。
- loading 状态。
- empty 状态。
- error 状态。
- success 数据渲染。
- 事件发出。
- 卸载清理。

容器类 Widget 还应覆盖 slot 约束。

## 最小 Widget 示例

最小 Text Widget 应包含：

```text
TextWidgetManifest
  -> type: builtin.text
  -> propsSchema
  -> defaults
  -> Vue component
  -> mock instance
  -> tests
```

第一阶段应优先实现一个简单但完整的 Widget，而不是一次性创建大量不完整组件。
