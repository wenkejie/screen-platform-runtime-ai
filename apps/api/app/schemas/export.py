from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class CheckpointRequest(BaseModel):
    note: str | None = None
    kind: str = "checkpoint"


class CheckpointResponse(BaseModel):
    id: str
    project_id: str
    version: int
    git_commit: str | None = None
    description: str | None = None
    created_at: str


class RestoreResponse(BaseModel):
    version: int
    restored_from: str
    workspace_path: str
    sha: str | None = None


class ExportRequest(BaseModel):
    run_verify: bool = False
    include_qa_report: bool = True
    note: str | None = None


class ExportResponse(BaseModel):
    export_path: str
    filename: str
    size_bytes: int
    files_count: int
    version: int
    sha: str | None = None
    build: dict[str, Any] | None = None
    qa_summary: dict[str, Any] | None = None
    download_path: str = Field(
        description="API path to download: /api/v1/projects/{id}/export/download?name=..."
    )
