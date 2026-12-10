from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ComponentTarget(BaseModel):
    component_id: str


class ModifyConstraints(BaseModel):
    preserve_layout: bool = True
    preserve_other_components: bool = True


class ModifyRequest(BaseModel):
    instruction: str
    target: ComponentTarget
    constraints: ModifyConstraints = Field(default_factory=ModifyConstraints)
    run_verify: bool = False
    run_qa: bool = False
    run_visual_qa: bool = False


class ComponentRead(BaseModel):
    id: str
    name: str
    type: str
    file: str
    symbol: str


class ModifyResponse(BaseModel):
    ok: bool
    changed_files: list[str]
    diff_summary: str
    before_sha: str
    after_sha: str
    backup_path: str | None = None
    intent: dict[str, Any] = Field(default_factory=dict)
    version: int | None = None
    verify: dict[str, Any] | None = None
    qa: dict[str, Any] | None = None


class RollbackResponse(BaseModel):
    ok: bool
    restored_from: str
    changed_files: list[str]
    before_sha: str
    after_sha: str


class FileContentRead(BaseModel):
    path: str
    content: str
