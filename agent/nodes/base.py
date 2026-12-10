from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from agent.state.schema import AgentState

AnalyzeFn = Callable[..., dict[str, Any]]
GenerateFn = Callable[..., Any]
VisualQaFn = Callable[..., dict[str, Any]]
EmitFn = Callable[[AgentState, str, dict[str, Any]], Awaitable[None]]
PersistRunFn = Callable[[AgentState, str], Awaitable[None]]
IsCancelledFn = Callable[[str], Awaitable[bool]]
WaitApprovalFn = Callable[[str], Awaitable[bool]]


@dataclass
class NodeContext:
    analyze_text: AnalyzeFn
    analyze_screenshot: AnalyzeFn
    generate_project: GenerateFn
    emit: EmitFn
    persist_run: PersistRunFn
    is_cancelled: IsCancelledFn
    wait_approval: WaitApprovalFn
    run_visual_qa: VisualQaFn | None = None
