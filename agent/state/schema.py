from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

MAX_REPAIR = 3

TaskStatus = Literal[
    "pending",
    "running",
    "awaiting_approval",
    "succeeded",
    "failed",
    "cancelled",
]

NodeStatus = Literal[
    "pending",
    "running",
    "succeeded",
    "failed",
    "skipped_by_mode",
]


class NodeRun(BaseModel):
    status: NodeStatus = "pending"
    started_at: str | None = None
    completed_at: str | None = None
    duration_ms: int | None = None
    output: dict[str, Any] = Field(default_factory=dict)
    error: str | None = None


class WorkflowEvent(BaseModel):
    id: int
    event: str
    data: dict[str, Any] = Field(default_factory=dict)


class AgentState(BaseModel):
    task_id: str
    project_id: str
    project_name: str = "ScreenAgent Project"
    status: TaskStatus = "pending"
    source_mode: Literal["screenshot", "text", "screenshot_and_text"] = "text"
    input: dict[str, Any] = Field(default_factory=dict)
    schema_json: dict[str, Any] | None = None
    workspace_path: str | None = None
    current_node: str | None = None
    repair_count: int = 0
    error: str | None = None
    awaiting_approval: bool = False
    cancelled: bool = False
    events: list[WorkflowEvent] = Field(default_factory=list)
    runs: dict[str, NodeRun] = Field(default_factory=dict)
    progress: int = 0
