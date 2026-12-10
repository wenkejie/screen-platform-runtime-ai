# 2026-12 代码审计与团队能力提升方案

> 审计对象：`screen-platform-aiagent`（monorepo，131 个 `.ts/.vue`，约 2.08 万行）
> 审计方式：跑通全部质量命令 + 通读核心模块（protocol / runtime-core / runtime / workbench / screen-agent）
> 结论一句话：**协议设计能力和类型纪律在同规模团队里属于上游，但工程化基础设施缺失，导致"好设计"没有变成"好代码"。**

---

## 一、总体评分

| 维度 | 评分 | 依据 |
| --- | --- | --- |
| 架构设计 | B+ | `docs/specs/` 2.5k 行协议文档、zod schema 完整、diagnostics 有错误码体系；但运行时应用没落地这套协议 |
| 类型安全 | A- | 全仓库 **0 个 `any`**、0 个 `@ts-ignore`，strict + exactOptionalPropertyTypes 全开；但闸门本身是红的 |
| 工程化 | D | lint / typecheck / build **三条命令全部失败**，无 CI，无 PR 模板，格式化靠自觉 |
| 可维护性 | C- | 1 个 2206 行组件、1 个 1645 行 script、9 个手写页面各写一遍同构逻辑 |
| 测试 | C | 68 个用例全绿，但 100% 集中在纯函数；7.4k 行的 `apps/runtime` **零测试** |
| 安全/数据诚信 | C | 密钥只走 dev 代理（正确）；但 UI 上的"区域/时间筛选"是乘系数伪造的 |

---

## 二、P0：必须本周闭环

### P0-1 质量闸门全线失效（已修复）

审计时实际执行结果：

| 命令 | 结果 | 根因 |
| --- | --- | --- |
| `pnpm lint` | **崩溃** | `strictTypeChecked` 全局生效，把 `.tmp/BigDataView/**` 的第三方 JS 和 `apps/runtime/screenflex.js` 拖进类型检查 → `await-thenable` 报 "requires type information" |
| `pnpm typecheck` | **3 error** | `homeDashboard.ts` 两处 `total: undefined` 违反 `exactOptionalPropertyTypes`；`HomePage.vue` 有死代码 |
| `pnpm build` | **2 处失败** | `plugin-sdk` / `widget-sdk` / `mock-server` 的 tsconfig 缺 `allowImportingTsExtensions: false`；`apps/admin`、`apps/editor` 是空目录却挂着 `vite build` |
| `pnpm test` | 68 passed | 唯一健康的闸门 |

**这说明什么**：团队过去是"靠人眼保证质量"。闸门红着，就等于没有闸门——任何人提交任何代码都不会被拦住。

已处理：`eslint.config.js` 重写（收敛作用域 + 关闭排版规则 + 债务规则降级）、两处类型错误修正、空壳模块构建脚本停用、补 `.github/workflows/ci.yml`。
详见 `docs/engineering/quality-gates.md`。

### P0-2 架构双轨：runtime 完全绕过了自己的协议

`apps/runtime` 里搜索 `ScreenView` / `loadScreenConfig` / `screenConfig`：**0 处命中**。

也就是说：

- `packages/protocol`（322 行 schema + 诊断）、`runtime-vue/ScreenView`、`chart-engine` 这套"配置驱动渲染"能力，**只有 workbench 在用**；
- 真正面向业务的大屏（`apps/runtime`，7.4k 行、9 个页面）是另起炉灶手写的：自己的 `mock/home.ts` 类型、自己的 `EChartPanel`、自己的取数缓存。

结果：**两套渲染栈、两套数据结构、两套改法**。AGENTS.md 写的 "Configuration Driven / Runtime First / Widget First" 在业务侧没有生效。

> 这是最贵的技术债：每加一个业务大屏，就要再抄一遍 500 行页面；协议层的校验、诊断、AI 可生成能力全部拿不到。

### P0-3 五个"空壳模块"制造了完成度假象

`apps/admin`、`apps/editor`、`packages/plugin-sdk`、`packages/widget-sdk`、`packages/mock-server` 的 `src/` 只有一个 `.gitkeep`，但 README 的目录树把它们列为已完成模块，`AGENTS.md` 也据此描述架构。

新人接手会以为"插件体系已经有了"，实际是从零。**架构图不能当交付物。**

### P0-4 UI 上的筛选是"乘系数"伪造的

`apps/runtime/src/App.vue`：

```ts
const timeRangeOptions = [
  { label: "2026-01-01 至 2026-03-05", value: "q1", multiplier: 1 },
  { label: "2026-03-06 至 2026-05-31", value: "q2", multiplier: 1.14 },
  ...
];
const regionOptions = [
  { label: "上海海关", value: "shanghai", multiplier: 0.42 },
```

切换"上海海关"并不会重新取数，只是把展示数字乘以 0.42（并向下传给所有页面）。

演示阶段可以理解，但**必须显式标注"示例数据"**，否则一旦对外演示，等于用假数据回答业务问题。这是产品诚信问题，不是技术问题。

---

## 三、P1：本月内处理

| # | 问题 | 证据 | 影响 |
| --- | --- | --- | --- |
| 1 | 上帝组件 | `WorkbenchPage.vue` 2206 行，`<script setup>` 1645 行，58 个函数 | 改一处要读全程；无法并行开发；无法测试 |
| 2 | 复制粘贴页面 | 9 个页面各写一遍模块卡片/tab/取数版本号；`HomePage.vue` 里 22 处模块渲染类名 | 一个样式改动要改 9 处，必然漏 |
| 3 | 取数层裸奔 | `homeDashboard.ts:445/555` 的 `fetch` 无超时、无 `AbortController`；HomePage 手写 `cache + pending + refreshVersion` | 弱网永久 loading；切页后旧响应回写覆盖新数据（竞态） |
| 4 | 日志即 `console.warn` | runtime 9 个文件 37 处 `console.warn`，无 requestId、无级别、无聚合 | 线上出问题只能靠用户截图 |
| 5 | 同一逻辑两份实现 | `apps/runtime/src/screenflex.ts`（2970B）与 `apps/runtime/screenflex.js`（1921B） | 改缩放策略要改两份，必然漂移 |
| 6 | 测试盲区 | `apps/runtime` 0 个 `.test.ts`；68 个用例全在纯函数层 | 重构不敢动，只能加 if |
| 7 | 开发期"后端"冒充后端 | `vite-mock-library-plugin.ts` 820 行，在 Vite dev server 里做文件读写；无鉴权；路径校验用 `startsWith(root)`（`/root-evil` 可绕过） | 只存在于 `pnpm dev`，部署即失效；且是个本地任意文件写入口 |
| 8 | AI 代理无边界 | `vite-deepseek-plugin.ts` 无 body 大小限制、无超时、无速率限制，上游 error message 原样回给浏览器 | dev 环境被当成免费网关；错误信息可能泄露上游细节 |

---

## 四、团队能力诊断（基于代码证据，不看简历）

**已经很强的三件事，请保持：**

1. **类型纪律**：0 个 `any`，`strict` + `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess` 全开还能跑。很多团队做不到。
2. **协议思维**：`screen-config.ts` 的 discriminated union、`ProtocolDiagnostic` 错误码、`load-screen.ts` 的三段校验（schema → 引用完整性 → 注册表），是标准做法。
3. **AI 集成的工程化**：`run.ts` 的"生成 → schema 校验 → 失败带诊断重试 → 仍失败回退样例"闭环，比大多数"直接 `JSON.parse(模型输出)`"的实现成熟。

**三个共性短板（也是本次提升的靶心）：**

1. **只有"写代码"环节，没有"守代码"环节**。三道闸门全红却无人发现 → 团队缺的不是能力，是流程。
2. **抽象滞后于复制**。第二个页面出现时就该抽 `ModuleGrid`，实际是第 9 个页面还在复制。判断标准很简单：**同一段结构出现第 2 次就抽，不要等第 3 次。**
3. **前端同学的数据层经验缺口**。无超时/取消/竞态处理/结构化日志——这是后端基本功，正好对应团队"前后端融合"的目标。

---

## 五、90 天提升计划

### 第 1–2 周：先把闸门立起来（已完成 80%）

- [x] CI（typecheck / lint / test / build 四道）
- [x] 闸门策略与债务基线（139 warning）
- [x] Review Checklist（`docs/engineering/code-review-checklist.md`）
- [ ] 团队约定：**PR 必须绿，reviewer 只看阻断项**
- [ ] 每周五 30 分钟「本周最烂的一段代码」复盘（匿名，只讲模式不讲人）

### 第 3–4 周：止血复制粘贴

- 抽 `ModuleGrid` + `useModuleCharts()`，先替换 2 个页面，灰度对比后再替换剩余 7 个
- 拿 `WorkbenchPage.vue` 做一次"拆分示范 PR"：按 `chat / library / html-preview / snapshot` 拆 4 个 composable，主文件目标 < 500 行
- 目标：`> 400 行` 的 `.vue` 从 6 个降到 3 个

### 第 5–8 周：补数据层与测试

- 建 `shared/request.ts`：超时（10s）、`AbortController`、统一错误类型、结构化日志、竞态丢弃
- 替换 `homeDashboard.ts` 的裸 `fetch`；删掉 HomePage 手写的版本号逻辑
- 给 `applyHomeChartResponses` / `responseToChart` 等纯函数补测试（这是最容易测、收益最高的部分）
- 目标：runtime 纯函数覆盖率 > 60%，warning 降到 60 以下

### 第 9–12 周：runtime 迁到协议驱动

- 选 1 个页面（建议 `ZonghePage`，结构最简单）用 `ScreenConfig` + `ScreenView` 重写，与旧页并存，用 `?legacy=1` 切换对比
- 验证三件事：视觉一致、AI 能改、配置能存
- 跑通后再决定是否全量迁移；**不要一次性重写 9 个页面**

### 衡量指标（每月公示）

| 指标 | 现状 | 30 天 | 90 天 |
| --- | --- | --- | --- |
| lint warning | 139 | < 80 | 0（strict 全开） |
| 闸门绿灯率 | 1/4 | 4/4 | 4/4 |
| `> 400 行` 的 `.vue` | 6 | 4 | ≤ 2 |
| runtime 测试文件 | 0 | 5 | 12 |
| 绕过协议的页面 | 9 | 9 | ≤ 6 |

---

## 六、配套培训（6 讲，每讲 45 分钟，用本仓库真实代码做教材）

1. **严格模式实战**：`exactOptionalPropertyTypes` 为什么让 `total: undefined` 报错；条件展开 `...(x ? {x} : {})` 的正确用法。
2. **组合式函数与可测试性**：把 1645 行 script 拆成 4 个 composable 的现场演示。
3. **前端数据层**：超时、取消、竞态、重试、降级——用 `homeDashboard.ts` 做 before/after。
4. **协议驱动与 Widget 边界**：为什么"手写页面"在第 3 个大屏时一定会失控。
5. **测试策略**：纯函数单测 / 组件行为测试 / 契约测试，各自该测什么、不该测什么。
6. **Review 演练**：拿本仓库一个真实 PR，全员按 Checklist 打分，对比差异。

---

## 七、本次审计已落地的改动

| 文件 | 改动 |
| --- | --- |
| `eslint.config.js` | 收敛类型规则作用域、忽略第三方目录、关闭 8 条排版规则、17 条债务规则降级为 warn |
| `apps/runtime/src/datasources/homeDashboard.ts` | 两处 `exactOptionalPropertyTypes` 违规改为条件展开/字段剔除 |
| `apps/runtime/src/pages/HomePage.vue` | 删除未使用的 `filteredCenterStats` |
| `packages/{plugin-sdk,widget-sdk,mock-server}/tsconfig.json` | 补 `allowImportingTsExtensions: false`，与兄弟包一致 |
| `apps/{admin,editor}/package.json` | 停用空壳应用的 `build`/`dev`，保留 `build:todo` 提醒 |
| `tsconfig.json` | 引用 `tsconfig.node.json`，修复 `vitest.config.ts` 不在 project service 的报错 |
| `.github/workflows/ci.yml` | 新增 CI 四道闸门 |
| `docs/engineering/*.md` | 闸门策略、Review Checklist、本文档 |

> 以上改动均未提交，`git diff` 可逐条复核。
