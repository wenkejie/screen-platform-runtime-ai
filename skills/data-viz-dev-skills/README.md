# data-viz-dev-skills

跨项目数据可视化 / 大屏开发 Skills 包。

## 从这里开始

请先读：**[使用说明.md](./使用说明.md)**

| 文档 | 作用 |
| --- | --- |
| [使用说明.md](./使用说明.md) | 安装、拷贝、Prompt、执行目录、与 UI 改造说明同结构的手册 |
| [AGENTS.md](./AGENTS.md) | 整包任务调度入口 |
| [SKILL.md](./SKILL.md) | 编排技能（Cursor 发现用） |
| [review/自我审查清单.md](./review/自我审查清单.md) | 改造完成后自查 |
| [reference/](./reference/) | 画布 / 图表 / 数据 / 视觉规则主体 |

## 快速安装

```bash
./scripts/install-data-viz-skills.sh
```

## 五步流程

1. 截图分析 → `docs/screenshot-spec.md`
2. 组件边界
3. 页面还原 + 缩放
4. 图表生成
5. 视觉验收 → `docs/visual-acceptance.md`

## 常用 Prompt

```text
根据 @skills/data-viz-dev-skills/使用说明.md，帮我按流程实现这张大屏截图。
先只做截图分析，产出 docs/screenshot-spec.md。
```

```text
根据 @skills/data-viz-dev-skills/AGENTS.md，改造执行目录下的文件。
执行目录：src/pages/xxx/
结束后按 review/自我审查清单.md 自查。
```
