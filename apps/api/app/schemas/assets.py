from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class AssetRead(BaseModel):
    id: UUID
    project_id: UUID | None
    asset_type: str
    original_name: str | None
    file_path: str
    mime_type: str | None
    file_size: int | None
    checksum: str | None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime

    model_config = {"from_attributes": True}
