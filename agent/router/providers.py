"""Thin provider surface for agent nodes.

Phase 6 wires real callables through ``NodeContext`` from ``apps/api``
(``ModelRouter`` + ``generate_project``). This module documents the contract
so a future LangGraph / worker process can swap implementations without
importing FastAPI internals into node handlers.
"""

from __future__ import annotations

from typing import Any, Protocol
from uuid import UUID


class TextAnalyzer(Protocol):
    def __call__(self, **kwargs: Any) -> dict[str, Any]: ...


class ScreenshotAnalyzer(Protocol):
    def __call__(self, **kwargs: Any) -> dict[str, Any]: ...


class ProjectGenerator(Protocol):
    def __call__(
        self,
        *,
        project_id: UUID,
        schema: dict[str, Any],
        run_verify: bool = False,
    ) -> Any: ...
