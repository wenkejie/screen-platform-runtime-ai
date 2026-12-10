from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Rect(BaseModel):
    x: float
    y: float
    width: float = Field(gt=0)
    height: float = Field(gt=0)


class ProjectInfo(BaseModel):
    name: str = Field(min_length=1)
    description: str | None = None
    source_mode: Literal["screenshot", "text", "screenshot_and_text"]


class Canvas(BaseModel):
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    scale_mode: Literal["contain", "cover", "fill"]
    background: str | None = None


class Design(BaseModel):
    theme: str = Field(min_length=1)
    colors: dict[str, str]
    font_family: list[str] | None = None
    grid_gap: float | None = None

    @field_validator("colors")
    @classmethod
    def colors_not_empty(cls, value: dict[str, str]) -> dict[str, str]:
        if not value:
            raise ValueError("colors must not be empty")
        return value


class Region(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    name: str | None = None
    type: str = Field(min_length=1)
    rect: Rect
    style: dict[str, Any] | None = None
    children: list[str] | None = None


class Layout(BaseModel):
    model_config = ConfigDict(extra="allow")

    type: str = Field(min_length=1)
    header_height: float | None = None
    regions: list[Region]


class ComponentData(BaseModel):
    source_id: str = Field(min_length=1)
    mapping: dict[str, str] | None = None


class Component(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    name: str | None = None
    type: str = Field(min_length=1)
    region_id: str | None = None
    rect: Rect
    props: dict[str, Any] | None = None
    data: ComponentData | None = None
    style: dict[str, Any] | None = None
    recognition: dict[str, Any] | None = None
    generation: dict[str, Any] | None = None


class DataSource(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: str = Field(min_length=1)
    type: str = Field(min_length=1)
    description: str | None = None
    fields: list[dict[str, Any]]


class Generation(BaseModel):
    model_config = ConfigDict(extra="allow")

    framework: str = Field(min_length=1)
    build_tool: str = Field(min_length=1)
    language: str = Field(min_length=1)
    chart_library: str | None = None
    priority: str | None = None


class Confirmation(BaseModel):
    status: Literal["draft", "confirmed"]
    at: str | None = None


class ScreenSchemaDoc(BaseModel):
    model_config = ConfigDict(extra="allow")

    schema_version: str = Field(min_length=1)
    project: ProjectInfo
    canvas: Canvas
    design: Design
    layout: Layout
    components: list[Component]
    assets: list[dict[str, Any]] = Field(default_factory=list)
    data_sources: list[DataSource] = Field(default_factory=list)
    generation: Generation
    constraints: dict[str, Any] | None = None
    uncertainties: list[Any] = Field(default_factory=list)
    confirmation: Confirmation | None = None

    @model_validator(mode="after")
    def cross_checks(self) -> ScreenSchemaDoc:
        region_ids = [r.id for r in self.layout.regions]
        if len(set(region_ids)) != len(region_ids):
            raise ValueError("layout.regions id must be unique")

        component_ids = [c.id for c in self.components]
        if len(set(component_ids)) != len(component_ids):
            raise ValueError("components id must be unique")

        source_ids = {d.id for d in self.data_sources}
        width, height = self.canvas.width, self.canvas.height

        for component in self.components:
            if component.region_id and component.region_id not in region_ids:
                raise ValueError(f"region_id '{component.region_id}' not found")
            if component.data and component.data.source_id not in source_ids:
                raise ValueError(
                    f"data.source_id '{component.data.source_id}' not found"
                )
            rect = component.rect
            if (
                rect.x < 0
                or rect.y < 0
                or rect.x + rect.width > width
                or rect.y + rect.height > height
            ):
                raise ValueError("component rect must be inside canvas")
        return self
