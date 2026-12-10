# 数据分层（跨项目）

## 原则

**Mock 定形状，datasources 拉数，页面只消费聚合结果。**

```text
mock/*           → 确定字段形状与示例值
datasources/*    → 请求 + schema 校验（zod 或等价）
page / store     → 只拿聚合后的视图模型
chart/kpi/table  → 纯展示，不直连业务 API
```

## 开关

- 开发可用显式 mock 开关或 datasource 模式。
- **真实模式失败**：展示空态 / 错误态；**禁止**静默回退过期 mock（会掩盖线上故障）。
- Mock 须在注释或模块名中标明，不得伪装成实时接口结果。

## 校验

- 入站数据做 schema 校验；失败打日志并降级为空结构。
- 图表、表格、KPI 各自定义最小字段契约（如 `label` / `value` / `unit`）。

## AI / 人工改样式时

- 图表样式走 option 覆盖层；禁止用 `series.data` 伪造业务数据。
- KPI / 文本 / 表格走各自 props（variant、align、size、layout），不要套图表字段。
