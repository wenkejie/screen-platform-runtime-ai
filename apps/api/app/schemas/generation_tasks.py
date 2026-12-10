from __future__ import annotations

from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class CreateGenerationTaskRequest(BaseModel):
    project_id: UUID
    source_mode: Literal["screenshot", "text", "screenshot_and_text"] = "text"
    text: str | None = "生成暗色科技风运行总览大屏"
    asset_id: UUID | None = None
    instructions: str | None = None
    force_qa_fail: bool = False
    force_qa_always_fail: bool = False
    run_visual_qa: bool = False


class ApproveRequest(BaseModel):
    approve: bool = True


class GenerationTaskRead(BaseModel):
    id: str
    project_id: str
    status: str
    progress: int
    source_mode: str
    workspace_path: str | None = None
    error: str | None = None
    awaiting_approval: bool = False
    repair_count: int = 0
    runs: dict[str, Any] = Field(default_factory=dict)
    events: list[dict[str, Any]] = Field(default_factory=list)


class ArtifactsRead(BaseModel):
    workspace_path: str | None = None
    schema_json: dict[str, Any] | None = None
