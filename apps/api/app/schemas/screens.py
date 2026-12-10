from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CanvasInput(BaseModel):
    width: int = Field(default=1920, ge=800, le=3840)
    height: int = Field(default=1080, ge=600, le=2160)


class AnalyzeScreenshotRequest(BaseModel):
    project_id: UUID
    asset_id: UUID
    canvas: CanvasInput = Field(default_factory=CanvasInput)
    instructions: str | None = None


class RequirementsRequest(BaseModel):
    project_id: UUID
    text: str = Field(min_length=1)
    canvas: CanvasInput = Field(default_factory=CanvasInput)


class FromInputRequest(BaseModel):
    project_id: UUID
    source_mode: Literal["screenshot", "text", "screenshot_and_text"]
    text: str | None = None
    asset_id: UUID | None = None
    canvas: CanvasInput = Field(default_factory=CanvasInput)
    instructions: str | None = None


class ScreenSchemaPatch(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    schema_json: dict[str, Any]


class ConfirmRequest(BaseModel):
    confirm: bool = True


class ScreenSchemaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True, protected_namespaces=())

    id: UUID
    project_id: UUID
    version: int
    source_type: str
    schema_json: dict[str, Any]
    created_at: datetime


class ValidationErrorItem(BaseModel):
    path: str
    message: str


class ValidateResponseData(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    ok: bool
    errors: list[ValidationErrorItem] = Field(default_factory=list)
    schema_json: dict[str, Any] | None = None
