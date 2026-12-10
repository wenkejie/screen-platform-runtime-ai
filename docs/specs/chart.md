# Chart Widget 规范

Chart 是一类数据驱动 Widget。Chart 不是独立于 Widget 的特殊系统，而是遵循 WidgetManifest、DataSource 和 Theme 协议的一组图表类 Widget。

## 设计目标

- 图表配置可序列化、可校验。
- 图表数据来自 DataSource，不直接请求接口。
- 图表样式优先使用 Theme token。
- 图表事件通过 Runtime 事件系统发出。
- 不同图表类型共享通用协议。

## ChartWidgetProps

建议通用结构：

```ts
export interface ChartWidgetProps {
  readonly title?: string;
  readonly chartType: ChartType;
  readonly dataset: ChartDatasetMapping;
  readonly axes?: ChartAxesConfig;
  readonly legend?: ChartLegendConfig;
  readonly tooltip?: ChartTooltipConfig;
  readonly palette?: ChartPaletteConfig;
  readonly animation?: ChartAnimationConfig;
}
```

支持的类型：

- `line`
- `bar`
- `pie`
- `map`（`chart.map`，需 `props.map`，内置 `china` / `fengqiao`）
- `number`

## 数据映射

Chart 不直接假设接口字段，必须通过 mapping 读取数据。

```ts
export interface ChartDatasetMapping {
  readonly sourcePath?: string;
  readonly xField?: string;
  readonly yField?: string;
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly seriesField?: string;
}
```

约束：

- mapping 必须在 props 中声明。
- DataSource 输出必须先经过 dataSchema 校验。
- 字段缺失时 Chart 应进入 error 或 empty 状态。

## Theme 集成

Chart 必须支持 palette token。

```ts
export interface ChartPaletteConfig {
  readonly token?: string;
  readonly colors?: readonly string[];
}
```

规则：

- 优先使用 `palette.token`。
- 局部 `colors` 只能作为覆盖。
- 没有配置时使用默认主题 palette。

## 事件

Chart 常见事件：

- `chart.pointClick`
- `chart.legendClick`
- `chart.brushChange`
- `chart.rangeChange`

事件 payload 必须可序列化，且不得包含图表库内部对象。

## 图表库边界

图表库属于实现细节，不应泄漏到 ScreenConfig。

约束：

- ScreenConfig 不保存 ECharts、Chart.js 等库的完整私有 option。
- 可以提供受控 escape hatch，但必须命名为 `advancedOptions` 并标记风险。
- 第一阶段优先定义平台通用 Chart 协议。

### advancedOptions

- 可选字段，类型为可序列化对象，由 chart-engine 与平台 option deep-merge。
- 允许样式类覆盖：`color`、`legend`、`tooltip`、`grid`、`xAxis`/`yAxis` 样式、`series` 样式（如 `smooth`、`radius`、`itemStyle`、`label`、`areaStyle`）。
- 禁止写入 ECharts `dataset`，以及用 `series[].data` / 类目轴 `data` 绕过 `dataSourceRef`；运行时合并后仍强制写回数据源算出的数据。
- 风险：库私有字段可能随 ECharts 升级失效，配置应尽量回到平台通用 props。

## 状态处理

Chart 必须处理：

- loading。
- empty。
- error。
- success。
- data updated。

空数据不应渲染成误导性的 0 数据。

## 测试要求

Chart 至少覆盖：

- mapping 成功。
- mapping 字段缺失。
- empty 数据。
- error 数据状态。
- palette token 解析。
- 图表事件发出。
- 不同 chartType 的最小渲染。
