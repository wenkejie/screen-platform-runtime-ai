# 大屏快照与模版库

## 定位

| 层级 | 位置 | 用途 |
|------|------|------|
| 草稿 | 浏览器 `localStorage` | 个人快速撤回，不进仓库 |
| 正式快照 | `mock/screens/*.json` | 当前项目可提交的 ScreenConfig |
| 模版库 | `mock/templates/*.json` | 可搜索、共享、套用的模版 |
| 长期历史 | git commit | diff / checkout / 协作 |

工作台开发态可通过 Vite API 读写 `mock/`。**不自动执行 git commit**；保存成功后由开发者手动提交。

## 文件约定

### 快照 `mock/screens`

- 文件名：`{screenId}.json`，与 `ScreenConfig.id` 对齐（小写、数字、连字符）。
- 内容：完整可校验的 `ScreenConfig`。
- 索引：`mock/screens/index.json`

```json
{
  "items": [
    {
      "id": "operations-overview",
      "name": "运营总览",
      "updatedAt": "2026-11-24T00:00:00.000Z",
      "path": "operations-overview.json"
    }
  ]
}
```

### 模版 `mock/templates`

- 文件名与索引字段同上。
- 索引额外支持 `description`、`tags`，用于搜索与共享展示。

```json
{
  "items": [
    {
      "id": "operations-overview",
      "name": "运营总览",
      "description": "标题 + 指标 + 柱状图 + 表格",
      "tags": ["运营", "示例"],
      "updatedAt": "2026-11-24T00:00:00.000Z",
      "path": "operations-overview.json"
    }
  ]
}
```

## 开发 API（Vite middleware）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/mock-screens` / `/api/mock-templates` | 列表（读 index） |
| GET | `/api/mock-screens/:id` / `/api/mock-templates/:id` | 读配置 |
| PUT | 同上 | 写入配置并更新 index |
| DELETE | 同上 | 删除文件并更新 index |

`id` 仅允许小写字母、数字、连字符。生产构建不暴露写接口；仅本地 Vite 开发服务器提供。

## 写入规则

- 工作台写入前用 `loadScreenConfig` 保证预览侧已校验；服务端对齐 `config.id` 与文件名。
- 模版套用：将模版配置加载为当前预览，再按需「保存到快照」或「存为模版」。
- 模版 index 的 `description` / `tags` 用于搜索与共享，不进入 ScreenConfig 本体。

## BigDataView 批量导入

`pnpm templates:import-bigdataview` 会把原版 HTML/JS/CSS 链接（或 `TEMPLATES_COPY=1` 复制）到 `mock/templates/html/bdv-*`，并写入 `format: "html"` 索引。  
开发服务器通过 `/template-assets/<id>/...` 托管这些资源；工作台套用后用 iframe 预览，与库内源码一致。  
`pnpm templates:validate` 校验 ScreenConfig schema，并检查 HTML 包入口文件存在。

## git 建议

```bash
git add mock/screens mock/templates
git commit -m "chore(screens): save 运营总览 snapshot"
```
