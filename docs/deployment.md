# Deployment

## 目标

将 `apps/runtime` 打包为内网可部署的静态站点。

## 构建

在仓库根目录执行：

```bash
pnpm install
pnpm --filter @screen-platform/runtime build
```

产物目录：

```text
apps/runtime/dist
```

## 部署方式

### 1. 根路径部署

将 `dist` 目录直接作为站点根目录。

访问示例：

```text
http://intranet-host/
```

### 2. 子路径部署

如果需要挂载到子路径，例如：

```text
http://intranet-host/screen-platform/
```

需要在 `apps/runtime/vite.config.ts` 中设置 `base`，然后重新构建。

## Nginx 示例

```nginx
server {
  listen 80;
  server_name intranet-host;

  location / {
    root /var/www/screen-platform/dist;
    try_files $uri $uri/ /index.html;
  }
}
```

## 内网注意事项

- 依赖应来自内网 registry，或提前准备好 `pnpm` 缓存。
- 当前运行时不依赖外部 CDN。
- 发布前建议执行 `pnpm --filter @screen-platform/runtime typecheck` 和 `pnpm --filter @screen-platform/runtime build`。
