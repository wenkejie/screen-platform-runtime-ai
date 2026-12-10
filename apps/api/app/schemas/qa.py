from __future__ import annotations

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class RunQaRequest(BaseModel):
    reference_asset_id: UUID | None = None
    run_install: bool = True
    run_build: bool = True
    run_typecheck: bool = False
    skip_browser: bool = False
    port: int = Field(default=5175, ge=1024, le=65000)


class QaResultRead(BaseModel):
    id: str
    project_id: str
    task_id: str | None = None
    score: float | None = None
    screenshot_path: str | None = None
    details: dict[str, Any] = Field(default_factory=dict)
    created_at: str


class RunQaResponse(BaseModel):
    ok: bool
    evaluation_id: str
    report: dict[str, Any]
    screenshot_path: str | None = None
