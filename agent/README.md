# agent/

ScreenAgent 编排层（Phase 6：显式节点图 + 异步 runner）。

| 子目录 | 职责 |
| --- | --- |
| `graph/` | 工作流边与条件（`run_workflow`；接口对齐 LangGraph，暂不强制依赖） |
| `nodes/` | vision / requirement / design / layout / coding / data / qa / repair / approval |
| `router/` | Provider 协议；实际 Mock 调用由 `apps/api` 注入 `NodeContext` |
| `state/` | `AgentState`、节点 runs、事件、repair 上限 |
| `prompts/` | 节点提示词（后续） |
| `tools/` | 受控工具（后续） |

## Phase 6 路径

`text` → requirement → design/layout → coding（`generate_project`）→ data → qa →（可选 repair ≤3）→ approval interrupt → succeeded。

由 `apps/api` 的 `workflow_runtime` 创建任务、持久化 `tasks` / `agent_runs` / `agent_messages` / `approvals`，并经 SSE 推送事件。

Phase 8：`tools/local_edit.py` 白名单读写；`repair_node` 可对 QA 问题做确定性补丁（`repair_from_qa`）。局部修改主路径在 API `local_modify` Mock Patcher。
