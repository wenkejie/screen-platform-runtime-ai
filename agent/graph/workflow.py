from __future__ import annotations

import logging

from agent.nodes.base import NodeContext
from agent.nodes.handlers import (
    approval_node,
    coding_node,
    data_node,
    design_node,
    layout_node,
    qa_node,
    repair_node,
    requirement_node,
    vision_node,
)
from agent.state.schema import MAX_REPAIR, AgentState

logger = logging.getLogger(__name__)


async def run_workflow(state: AgentState, ctx: NodeContext) -> AgentState:
    """Explicit node graph (LangGraph-ready)."""
    state.status = "running"
    await ctx.emit(state, "task_started", {"task_id": state.task_id})

    try:
        await vision_node(state, ctx)
        if state.cancelled:
            return state
        await requirement_node(state, ctx)
        if state.cancelled:
            return state
        if not state.schema_json:
            raise ValueError("schema_json missing after requirement/vision")

        await design_node(state, ctx)
        await layout_node(state, ctx)

        while True:
            if state.cancelled:
                return state
            await coding_node(state, ctx)
            await data_node(state, ctx)
            await qa_node(state, ctx)
            qa = state.runs.get("qa")
            if qa and qa.status == "succeeded":
                break
            if state.repair_count >= MAX_REPAIR:
                state.status = "failed"
                state.error = state.error or "repair limit exceeded"
                await ctx.emit(
                    state,
                    "task_failed",
                    {"task_id": state.task_id, "error": state.error},
                )
                return state
            await repair_node(state, ctx)

        await approval_node(state, ctx)
        if state.status == "cancelled":
            await ctx.emit(state, "task_cancelled", {"task_id": state.task_id})
            return state
        if state.status == "failed":
            await ctx.emit(
                state,
                "task_failed",
                {"task_id": state.task_id, "error": state.error},
            )
            return state

        state.status = "succeeded"
        state.current_node = None
        await ctx.emit(state, "task_completed", {"status": "success", "task_id": state.task_id})
        return state
    except Exception as exc:
        if state.cancelled or str(exc) == "task cancelled":
            state.status = "cancelled"
            state.error = "cancelled"
            await ctx.emit(state, "task_cancelled", {"task_id": state.task_id})
            return state
        logger.exception("workflow failed task=%s", state.task_id)
        state.status = "failed"
        state.error = str(exc)
        node = state.current_node or "master"
        run = state.runs.get(node)
        if run and run.status == "running":
            run.status = "failed"
            run.error = str(exc)
        await ctx.emit(
            state,
            "task_failed",
            {"task_id": state.task_id, "error": state.error, "node": node},
        )
        return state
