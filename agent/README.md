# agent/

ScreenAgent 编排层占位（Phase 0）。

| 子目录 | 职责 |
| --- | --- |
| `graph/` | LangGraph（或等价）工作流图 |
| `nodes/` | vision / requirement / design / layout / coding / data / qa / repair 等节点 |
| `prompts/` | 节点提示词 |
| `tools/` | 受控工具（文件、校验、Runner 调用等） |
| `router/` | 模型路由与 Provider Adapter |
| `state/` | 任务状态与中间态 |

现有 `packages/screen-agent`（edit-roles 等）计划在后续阶段迁入本目录；Phase 0 **不迁业务代码**。
