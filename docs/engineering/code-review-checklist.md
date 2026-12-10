# Code Review Checklist

> 用法：Reviewer 按顺序扫，**前 5 项是阻断项**，任一条不满足直接打回；后 4 项是改进项，可开 issue 后放行。
> 目标不是找茬，是让同一类错误只犯一次。

## 阻断项（Blocking）

### 1. 是否越过了协议层

- [ ] 新增的大屏配置/组件能力，是否走 `packages/protocol` 的 `ScreenConfig` + zod schema？
- [ ] 是否在业务组件里**硬编码**了本应配置化的东西（标题、颜色、坐标系、数据源地址）？
- [ ] `dataSourceRef` 是否被绕过，直接在 `advancedOptions` / `series.data` 里写死业务数据？

> 反例：`apps/runtime/src/pages/*.vue` 目前就是绕过协议的，详见审计报告 P0-2。新增代码不要继续复制这条路。

### 2. 分层是否被打破

- [ ] 组件里是否有 `fetch` 直接调用？应走 `datasources/*` 或 `datasource-engine`。
- [ ] 数据整形（把接口 `yAxis/xAxis` 转成图表项）是否写在 `.vue` 里？应在纯函数模块，可单测。
- [ ] 纯函数模块是否 import 了 `vue` / DOM？纯逻辑必须能在 node 环境跑测试。

### 3. 类型是否真的收住了

- [ ] 有没有 `any`、`as unknown as`、`@ts-ignore`？（`any` 在本仓库是 error）
- [ ] `JSON.parse` / 接口返回值是否先过 schema 或守卫函数，再断言类型？
- [ ] 可选字段是否用了 `?(...)` 条件展开，而不是 `field: undefined`？（`exactOptionalPropertyTypes` 下会报错）

### 4. 错误是否被看见

- [ ] `catch` 里是否有 `console.warn` 之后就没了？至少要有：用户可见提示 **或** 结构化日志 + 降级说明。
- [ ] 网络请求是否有超时/取消（`AbortController`）？没有超时的 `fetch` 会把页面永久挂在 loading。
- [ ] 失败时是否静默回退到 mock？回退必须在 UI 上标注"示例数据"，否则等于骗用户。

### 5. 生命周期是否干净

- [ ] ECharts 实例 `dispose` 了吗？`ResizeObserver` `disconnect` 了吗？事件监听成对移除了吗？
- [ ] `watch` / `setInterval` 在 `onBeforeUnmount` 里清了吗？
- [ ] 异步回调落地时组件可能已卸载，是否用版本号 / `AbortController` 丢弃过期结果？

## 改进项（Non-blocking）

### 6. 单文件是否失控

- [ ] `.vue` 的 `<script setup>` 超过 **400 行** 或函数超过 **15 个**，是否该拆 composable？
  （参考：`WorkbenchPage.vue` 1645 行 script / 58 个函数，是本仓库最大的可维护性风险）
- [ ] 一个函数是否同时做"取数 + 整形 + 渲染决策"？拆分后应各自可测。

### 7. 是否有第二份真相

- [ ] 同一份逻辑是否在仓库里存在两份实现？（例：`apps/runtime/screenflex.ts` 与 `apps/runtime/screenflex.js`）
- [ ] 同一份常量/枚举是否在多处重复定义？

### 8. 命名与可读性

- [ ] 布尔变量是否以 `is/has/can/should` 开头？函数是否动词开头？
- [ ] 是否用注释解释"为什么"，而不是"是什么"？（代码本身说明是什么）

### 9. 测试

- [ ] 新增纯函数是否有 `.test.ts`？
- [ ] 修 bug 时是否补了一条能复现该 bug 的测试？
- [ ] 协议/schema 变更是否补了合法与非法两组用例？

## Reviewer 话术模板

- 阻断：`[blocking] 这里绕过了 dataSourceRef 直接写死数据，运行时会和配置不一致。建议改成 ……，参考 docs/specs/widget.md#datasource。`
- 建议：`[nit] 这个 as 可以去掉，parse 之后已经有类型了。不阻塞合并。`
- 提问：`[q] 这里失败后回退 mock，UI 上会提示是示例数据吗？如果不会，用户会以为是真实数据。`

> 规矩：**一次 Review 只提阻断项和不超过 5 条 nit**。提太多等于没提。
