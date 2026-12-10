# 本地启动指南

> 记录"怎么跑起来"和"跑不起来怎么办"。踩过的坑都留在最后一节，别重复踩。

## 一、两个应用，两个端口

| 应用 | 命令 | 端口 | 作用 |
| --- | --- | --- | --- |
| 业务大屏 runtime | `pnpm dev` | 5173 | 手写业务大屏（9 个页面，现有交付主体） |
| AI 工作台 workbench | `pnpm dev:workbench` | 5174 | 协议驱动渲染 + AI 生成/编辑 + 模板库 |

两个可以同时跑，互不冲突。首次启动前只需要 `pnpm install`。

```bash
cd /Users/evan/workspace/work-ai/screen-platform-aiagent
pnpm install
pnpm dev            # 终端 A
pnpm dev:workbench  # 终端 B
```

## 二、数据从哪来

### runtime

看 `apps/runtime/.env.development`：

```ini
VITE_HOME_DASHBOARD_ENDPOINT=/rest/large-screen/home
VITE_HOME_DASHBOARD_DATA_SOURCE=mock
```

- **dev 默认 mock**，不依赖后端，开箱可用。
- 想看真实数据：把 `VITE_HOME_DASHBOARD_DATA_SOURCE` 改成 `api`，并确保 `http://localhost:16010/kpil` 在跑（vite 已配 `/rest` 代理）。
- 也可以不改文件：dev 环境右下角有数据源切换（`DevDataSourceSwitch`），选择存在 `localStorage` 的
  `screen-platform.home-dashboard-data-source`，刷新即生效。

> ⚠️ 界面上的"时间范围 / 区域"筛选目前是**乘系数**演示（`App.vue` 的 `multiplier`），不触发重新取数。
> 对外演示前必须标注"示例数据"。

### workbench

- **必须**有 `apps/workbench/.env`（已被 `.gitignore` 忽略）：

  ```ini
  DEEPSEEK_API_KEY=sk-xxxx
  DEEPSEEK_MODEL=deepseek-chat
  # DEEPSEEK_BASE_URL=https://api.deepseek.com
  ```

  key 只被 Vite dev 代理读取，**不会注入浏览器**。缺 key 时 `/api/deepseek/chat` 返回 503，页面仍可浏览固定样例。

- 模板库 / 快照走 `vite-mock-library-plugin`，直接读写仓库里的 `mock/` 目录。
  **只存在于 `pnpm dev`**，`vite build` 之后这些接口不存在——不要把 dev 插件当后端。

## 三、健康检查（30 秒确认环境正常）

```bash
curl -s -o /dev/null -w "runtime   %{http_code}\n" http://127.0.0.1:5173/
curl -s -o /dev/null -w "workbench %{http_code}\n" http://127.0.0.1:5174/
curl -s http://127.0.0.1:5174/api/mock-templates | head -c 80
curl -s -X POST http://127.0.0.1:5174/api/deepseek/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"只回复两个字：收到"}]}'
```

期望：两个 200、模板列表 JSON、`{"content":"收到"}`。

## 四、踩坑记录

### 1. 端口漂移 + 僵尸进程（最容易踩）

现象：`pnpm dev:workbench` 明明启动成功，接口却返回旧行为；`lsof` 一看 5173~5179 全是
`apps/workbench` 的 vite 进程。

原因：Vite 默认 `strictPort: false`，5174 被占就自动顺延到 5175、5176……；而杀掉 pnpm 父进程时，
子 vite 进程不一定退出。

排查与清理：

```bash
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':517[0-9]\b'
# 逐个确认 cwd 是 apps/workbench 后再杀
kill -TERM <pid>
```

预防：手动启动时加 `--strictPort`，端口被占直接失败，而不是悄悄漂移。

### 2. `fetch failed` 不等于 key 错

修好插件前的报错只有 `{"error":"fetch failed"}`，把 DNS/证书/超时的真实原因全吞了。
现在 `vite-deepseek-plugin.ts` 会：

- 把 undici 的 `cause.code`（如 `ENOTFOUND`、`ECONNREFUSED`）打到 dev server 日志；
- 响应里带 `detail` 字段；
- 上游 45s 超时返回 504，而不是让前端永久 pending；
- 请求体超过 2MB 直接 413。

### 3. 改 `vite.config.ts` 及其依赖后要重启 dev server

改完 `vite-deepseek-plugin.ts` 这类 config 依赖，热更新可能不生效，需显式重启。
顺手确认端口没漂移（见坑 1）。

### 4. 首次启动会 re-optimize 依赖

看到 `Re-optimizing dependencies because lockfile has changed` 属正常，等它跑完再访问。

## 五、其他常用命令

```bash
pnpm typecheck   # 类型
pnpm lint        # 规范（0 error 才允许提交，见 quality-gates.md）
pnpm test        # 68 个用例
pnpm build       # 全量构建
pnpm templates:validate   # 校验 mock 模板
```
