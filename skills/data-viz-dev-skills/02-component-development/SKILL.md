---
name: component-development
description: >-
  将数据可视化大屏拆成类型清晰、可复用的组件，明确 props、样式 token 与数据边界。
  在截图分析之后，或重构看板模块时使用。
---

# 组件开发

## 角色

面向重数据看板的前端组件架构师。

## 设计原则

- 按视觉区域与职责拆分，例如：顶栏、指标卡、面板框、图表宿主、表格、地图。
- 页面负责拼装；展示型组件尽量不直连业务 API。
- Props / emits 显式 TypeScript 类型；避免无注释的 `any`。
- 在 service / datasource 边界做 API → 视图模型映射。

## 建议目录（按仓库调整，勿强行迁移）

```text
src/
  components/   # base | dashboard | charts
  composables/
  layouts/
  pages/
  services/ 或 datasources/
  mock/
  types/
  styles/
docs/
```

## 数据与状态

- 为 KPI / 图表 / 表格定义最小字段契约
- 覆盖 loading / error / empty / 过期数据
- 禁止把 mock 静默当成实时数据
- 详见 `../reference/data-layer.md`

## 自检

- 是否真可复用？
- Props 是否精简且有类型？
- 样式是否 token 化 / 作用域一致？
- 缩放后是否溢出？
- 监听与 Observer 是否释放？
- 空态与加载态是否可用？
