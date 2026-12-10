# 质量闸门（Quality Gates）

> 2026-12 起生效。目标：让"能不能合"由机器判断，而不是由 Review 的人凭感觉判断。

## 1. 四条闸门

| 命令 | 含义 | 通过标准 | 失败后禁止 |
| --- | --- | --- | --- |
| `pnpm typecheck` | 类型契约 | 0 error（strict + exactOptionalPropertyTypes + noUncheckedIndexedAccess） | 合并 |
| `pnpm lint` | 代码规范 | 0 error；warning 总数不得高于上次（当前基线 **139**） | 合并 |
| `pnpm test` | 行为契约 | 全绿 | 合并 |
| `pnpm build` | 产物可构建 | 全绿 | 发布 |

CI 配置见 `.github/workflows/ci.yml`，PR 上四条全绿才允许合并。

## 2. 为什么 lint 允许 warning

2026-12 审计时 `pnpm lint` **根本跑不起来**（ESLint 崩在 `.tmp/**` 的第三方脚本上），
随后暴露出 148 个 error。一次性全修不现实，且会掩盖真正的高危问题。因此采用两步走：

1. **先让闸门能跑、能绿**：类型安全类规则降级为 `warn`，存量债务显性化。
2. **按周收敛**：每修完一类，把规则改回 `error`；规则清单在 `eslint.config.js` 的 `debtRules`。

> 红线：**warning 只许减少，不许增加**。PR 里新增 warning 视同新增 error。

当前债务分布（2026-12-02 基线）：

| 规则 | 数量 | 处理建议 |
| --- | --- | --- |
| `no-unsafe-assignment` | 36 | 主要来自 `JSON.parse` 结果直接断言，补一层 zod/守卫函数 |
| `no-unnecessary-condition` | 28 | 多为"防御性判空"，确认类型来源后删除判断或修正类型 |
| `restrict-template-expressions` | 24 | 模板字符串里塞 number/unknown，改为 `String(x)` 或 `String(x.toFixed())` |
| `no-unnecessary-type-assertion` | 13 | 多余的 `as`，删掉 |
| 其他 | 38 | 逐文件清理 |

## 3. 格式化不归 ESLint 管

`vue/max-attributes-per-line` 之类的排版规则曾贡献了 416 条 warning。
推荐后续接入 Prettier（或统一 VSCode 保存格式化），然后把 ESLint 限定在"正确性"上。
在接入前，这些规则已在 `eslint.config.js` 中关闭。

## 4. 占位模块约定

以下目录目前只有 `.gitkeep`，属于**已规划但未实现**的模块：

- `apps/admin`、`apps/editor`
- `packages/plugin-sdk`、`packages/widget-sdk`、`packages/mock-server`

它们的 `build` 脚本已停用（空 `src` 跑 `vite build` / 带 `allowImportingTsExtensions` 的 `tsc` 必然失败），
保留 `build:todo` 作为提醒。真正开始实现时：补 `index.html` / `src/index.ts`，再把 `build` 脚本加回来。

## 5. 提交前本地自检

```bash
pnpm typecheck && pnpm lint && pnpm test
```

只改文档可跳过 `build`；改协议（`packages/protocol`）、改公共包、改构建配置必须跑 `pnpm build`。
