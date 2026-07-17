# Theme 规范

Theme 是 `screen-platform` 的独立视觉协议。Widget 应通过 Theme token 获取全局视觉值，而不是硬编码颜色、字体、间距和阴影。

## 设计目标

- 主题可配置、可继承、可校验。
- Widget 样式通过 token 解耦。
- Runtime 可以在无主题配置时使用默认主题。
- 插件可以扩展主题 token，但不能污染全局命名空间。
- Theme 与 Widget、DataSource、Plugin 独立演进。

## ThemeConfig

建议结构：

```ts
export interface ThemeConfig {
  readonly id: string;
  readonly name?: string;
  readonly base?: string;
  readonly tokens: ThemeTokens;
  readonly overrides?: ThemeOverrideConfig;
  readonly metadata?: ThemeMetadata;
}
```

字段说明：

- `id`: 主题标识。
- `base`: 继承的基础主题。
- `tokens`: 当前主题 token。
- `overrides`: 针对 Widget type 或实例的覆盖。
- `metadata`: 非运行关键元信息。

## ThemeTokens

ThemeTokens 应按语义分类。

```ts
export interface ThemeTokens {
  readonly color?: Record<string, string>;
  readonly font?: Record<string, string | number>;
  readonly spacing?: Record<string, number>;
  readonly radius?: Record<string, number>;
  readonly shadow?: Record<string, string>;
  readonly motion?: Record<string, string | number>;
}
```

约束：

- token key 必须稳定。
- token value 必须可序列化。
- 公共 token 应使用语义命名，例如 `color.text.primary`。
- 插件 token 必须带命名空间。

## Token 引用

Widget props 可以引用 Theme token。

```ts
export interface ThemeTokenRef {
  readonly token: string;
  readonly fallback?: string | number;
}
```

规则：

- token 缺失时使用 fallback。
- fallback 缺失时使用默认主题。
- 仍无法解析时输出 warning diagnostics。

## 覆盖策略

ThemeOverrideConfig 用于局部覆盖。

覆盖层级从低到高：

1. default theme。
2. base theme。
3. screen theme。
4. widget type override。
5. widget instance override。

高层级覆盖低层级，但不得修改原始主题对象。

## Runtime 解析

Runtime 启动时应预解析主题。

```text
load default theme
  -> resolve base theme
  -> merge screen theme
  -> apply overrides
  -> expose RuntimeTheme
```

RuntimeTheme 必须是只读结构。

## 插件扩展

插件可以扩展 theme token 或 resolver。

约束：

- 必须声明 `theme` capability。
- token 必须使用插件命名空间。
- 不得覆盖核心 token，除非显式 override。
- 扩展失败必须进入 diagnostics。

## Widget 使用规则

Widget 使用主题时必须遵守：

- 优先读取 token。
- props 可提供局部覆盖。
- 不硬编码全局视觉值。
- 默认样式必须在无主题配置时可运行。
- 图表类 Widget 必须支持 palette token。

## 测试要求

Theme 至少覆盖：

- 默认主题可解析。
- base 继承。
- token 缺失 fallback。
- widget type override。
- widget instance override。
- 插件 token 扩展。
- diagnostics 输出。
