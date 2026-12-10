# 计划：仓库快照 + 模版库

## 目标

把「可提交的大屏配置」从浏览器草稿中拆出来：

1. **草稿历史**：`localStorage`，个人快速撤回。
2. **仓库快照**：`mock/screens`，项目正式配置，用 git 留存。
3. **模版库**：`mock/templates`，可搜索、共享、增删改查，并一键套用到预览。

## 模版格式与来源

| origin | format | 内容 | 产品语义 |
|--------|--------|------|----------|
| `internal` | `screen` | `*.json` ScreenConfig | **自建模版**：正式创建 / 套用 / 编辑 |
| `external` | `html` | `html/<id>/` 资源包 | **外部导入素材**：临时预览；AI 转为自建后续实现 |

详见 [template-origin.md](./template-origin.md)。

BigDataView 等外部包仍以原版 HTML/JS/CSS 托管便于对照，但不再与自建模版共用「套用」语义。

## 已实现

| 能力 | 说明 |
|------|------|
| 约定文档 | `docs/specs/screen-snapshot.md` |
| Vite API | screens/templates CRUD + `/template-assets/*` 静态托管 |
| 仓库快照 UI | 保存当前 / 从仓库加载 |
| 设计图导入 | 版面/配色分析 + DeepSeek 生成 ScreenConfig 自建模版，入库并刷新预览；失败回退启发式模板 |
| 模版库 UI | 自建 / 外部导入分栏；自建模版正式套用 |
| HTML 模版编辑 | 套用后可进编辑模式：源码读写、保存刷新、对话改写 |
| 模块清单（旁路） | `mock/templates/meta/<id>/modules.json`；导入/扫描生成草稿，编辑态确认写回；预览注入 `data-bdv-module-id` |
| BigDataView 导入 | 链接/复制原版资源到 `mock/templates/html/bdv-*`，并生成 modules 草稿 |

## 使用方式

```bash
# 首次或更新 BigDataView 资源（默认 symlink，省磁盘；完整复制用 TEMPLATES_COPY=1）
pnpm templates:import-bigdataview
pnpm templates:modules   # 仅为已有模版补扫 modules.json（不覆盖已确认）
pnpm templates:validate

pnpm dev:workbench
# 模版库 → 套用 bdv-* → 编辑模式按模块清单点选 → 对话修改
```

### 模块清单约定

- 路径：`mock/templates/meta/<id>/modules.json`（与 HTML 资源分离，symlink 模版也可写）
- 字段：`id / label / selector / role / status(draft|confirmed) / fingerprint`
- 编辑态：优先按注入的 `data-bdv-module-id` 选中整模块；可「重新扫描」「确认全部草稿」「确认当前为模块」
- **不**要求统一重构各模版 DOM

## BigDataView 导入细节

1. 源码目录：`.tmp/BigDataView/src/web`（可自动从 Gitee 稀疏拉取）
2. 目录清单：`scripts/bigdataview-catalog.json`
3. 导入脚本：`scripts/import-bigdataview-templates.mjs`
4. 索引字段：`format=html`、`entry`、`previewUrl`、`assetBase`
5. `mock/templates/html/bdv-*` 默认 gitignore（体积约 1.5G），团队本地执行导入即可

### 预览 CDN / 地图降级

原模版大量引用失效的百度地图 AK（`api.map.baidu.com` 瓦片 `ERR_EMPTY_RESPONSE`）与旧 CDN。  
托管层在返回 HTML/JS 时自动：

- 去掉 `meta refresh` 跳转
- 将百度地图脚本替换为 `/template-shims/bmap-stub.js`
- 拦截瓦片/图片/XHR/fetch，避免控制台刷屏
- 把 `libs.baidu.com/jquery`、`echarts.baidu.com` 等改写到 jsDelivr

说明：原仓库无 LICENSE；README 要求免费分享、勿打包出售。

## 后续

- **外部导入完整链路**：AI 重构为内部 ScreenConfig，样式对齐后入库（见 template-origin.md）
- 生产只读模版分发 / CDN
- 独立模版市场页
