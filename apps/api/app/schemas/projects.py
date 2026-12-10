from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None
    status: str = "active"
    framework: str = "vue3"
    canvas_width: int = Field(default=1920, ge=800, le=3840)
    canvas_height: int = Field(default=1080, ge=600, le=2160)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: str | None = None
    framework: str | None = None
    canvas_width: int | None = Field(default=None, ge=800, le=3840)
    canvas_height: int | None = Field(default=None, ge=600, le=2160)
    workspace_path: str | None = None


class ProjectRead(BaseModel):
    id: UUID
    owner_id: UUID | None
    name: str
    description: str | None
    status: str
    framework: str
    canvas_width: int
    canvas_height: int
    workspace_path: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProjectListData(BaseModel):
    items: list[ProjectRead]
    total: int
    limit: int
    offset: int


class ProjectVersionCreate(BaseModel):
    description: str | None = None
    git_commit: str | None = Field(default=None, max_length=100)


class ProjectVersionRead(BaseModel):
    id: UUID
    project_id: UUID
    version: int
    git_commit: str | None
    description: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
