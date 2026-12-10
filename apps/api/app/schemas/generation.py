from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class GenerateProjectRequest(BaseModel):
    schema_id: UUID | None = None
    schema_json: dict[str, Any] | None = None
    run_verify: bool = False


class GenerateProjectData(BaseModel):
    workspace_path: str
    files: list[str] = Field(default_factory=list)
    verify: dict[str, Any] | None = None
    schema_version_used: int | None = None
