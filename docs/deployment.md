# Deployment

## 目标

`apps/runtime` 支持多种发布形式，按环境选择不同构建命令即可。

## 基础命令

```bash
pnpm install
pnpm --filter @screen-platform/runtime typecheck
```

## 数据源策略

运行时通过 `VITE_HOME_DASHBOARD_DATA_SOURCE` 控制首页与分屏数据来源。

```text
mock: 使用本地 mock 响应，适合本地开发。
api: 请求真实接口，适合构建后的部署产物。
```

默认配置：

- `pnpm --filter @screen-platform/runtime dev` 使用 `.env.development`，数据源为 `mock`
- `build:web` / `build:embed` / `build:file-open` / `build:standalone` 数据源为 `api`

真实接口地址通过 `VITE_HOME_DASHBOARD_ENDPOINT` 控制。本地开发若临时需要联调真实后端，可以把 `.env.development` 改为：

```bash
VITE_HOME_DASHBOARD_DATA_SOURCE=api
VITE_HOME_DASHBOARD_ENDPOINT=/rest/large-screen/home
```

## 1. Web 静态站点

适合 Nginx、Apache、对象存储静态站点。

```bash
pnpm --filter @screen-platform/runtime build:web
```

产物：

```text
apps/runtime/dist
  index.html
  assets/runtime.js
  assets/runtime.css
```

特点：

- 使用相对路径
- 适合挂载到子路径或作为独立静态站点
- 适合多页面项目共享 `assets`

## 2. 嵌入式资源包

适合嵌入到其他项目中，由宿主页面统一管理资源。

```bash
pnpm --filter @screen-platform/runtime build:embed
```

产物同 Web 静态站点。

建议：

- 直接复用 `index.html`
- 或把 `assets/runtime.js`、`assets/runtime.css` 拷贝到宿主项目资源目录
- 宿主页面自行引入

## 3. file:// 直开版

适合本地直接打开 HTML 文件查看，无需起服务。

```bash
pnpm --filter @screen-platform/runtime build:file-open
```

产物：

```text
apps/runtime/dist
  index.html
  assets/runtime.js
  assets/runtime.css
```

特点：

- 不使用 `type="module"`
- 不依赖外部服务器
- 适合本地演示和离线检查

## 4. 单文件版

适合快速传递或极简离线查看。

```bash
pnpm --filter @screen-platform/runtime build:standalone
```

产物：

```text
apps/runtime/dist/index.html
```

特点：

- HTML 内联 JS/CSS
- 不依赖额外资源文件
- 适合单文件拷贝

## 常见选择

- 要正式部署到内网服务器，优先用 `build:web`
- 要给其他系统嵌入复用，优先用 `build:embed`
- 要直接双击 HTML 打开，优先用 `build:file-open`
- 要发一个最轻的离线文件，优先用 `build:standalone`

## 发布前检查

```bash
pnpm --filter @screen-platform/runtime typecheck
pnpm --filter @screen-platform/runtime build:web
```

如果你要发布其它模式，把上面的 `build:web` 换成对应命令即可。
