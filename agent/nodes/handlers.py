from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from agent.nodes.base import NodeContext
from agent.state.schema import AgentState, NodeRun


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _start(state: AgentState, name: str, ctx: NodeContext) -> None:
    if await ctx.is_cancelled(state.task_id):
        state.cancelled = True
        state.status = "cancelled"
        raise RuntimeError("task cancelled")
    state.current_node = name
    run = state.runs.get(name) or NodeRun()
    run.status = "running"
    run.started_at = _now()
    run.error = None
    state.runs[name] = run
    await ctx.emit(state, "agent_started", {"agent": name, "status": "running"})
    await ctx.persist_run(state, name)


async def _finish(
    state: AgentState,
    name: str,
    ctx: NodeContext,
    *,
    output: dict[str, Any] | None = None,
    status: str = "succeeded",
    error: str | None = None,
) -> None:
    run = state.runs.get(name) or NodeRun()
    run.status = status  # type: ignore[assignment]
    run.completed_at = _now()
    run.output = output or {}
    run.error = error
    if run.started_at:
        try:
            start = datetime.fromisoformat(run.started_at)
            end = datetime.fromisoformat(run.completed_at)
            run.duration_ms = int((end - start).total_seconds() * 1000)
        except ValueError:
            run.duration_ms = None
    state.runs[name] = run
    await ctx.emit(
        state,
        "progress",
        {"agent": name, "status": status, "progress": state.progress, "error": error},
    )
    await ctx.persist_run(state, name)


async def vision_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "vision", ctx)
    if state.source_mode == "text":
        await _finish(
            state,
            "vision",
            ctx,
            status="skipped_by_mode",
            output={"reason": "text mode"},
        )
        return state
    asset_id = (state.input or {}).get("asset_id")
    schema = ctx.analyze_screenshot(
        project_name=state.project_name,
        source_mode=state.source_mode,
        canvas_width=int((state.input or {}).get("canvas_width") or 1920),
        canvas_height=int((state.input or {}).get("canvas_height") or 1080),
        instructions=(state.input or {}).get("instructions"),
        asset_id=str(asset_id) if asset_id else None,
        text=(state.input or {}).get("text"),
    )
    state.schema_json = schema
    state.progress = max(state.progress, 20)
    await _finish(state, "vision", ctx, output={"schema_keys": list(schema.keys())})
    return state


async def requirement_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "requirement", ctx)
    if state.source_mode == "screenshot" and not (state.input or {}).get("text"):
        await _finish(
            state,
            "requirement",
            ctx,
            status="skipped_by_mode",
            output={"reason": "screenshot-only"},
        )
        return state
    text = (state.input or {}).get("text") or "生成大屏"
    schema = ctx.analyze_text(
        project_name=state.project_name,
        source_mode="text" if state.source_mode == "text" else state.source_mode,
        canvas_width=int((state.input or {}).get("canvas_width") or 1920),
        canvas_height=int((state.input or {}).get("canvas_height") or 1080),
        text=text,
        asset_id=(state.input or {}).get("asset_id"),
        instructions=(state.input or {}).get("instructions"),
    )
    if state.source_mode == "screenshot_and_text" and state.schema_json:
        # Prefer merge via analyze with both — already handled if vision ran; keep text desc
        merged = dict(state.schema_json)
        merged["project"] = {
            **(merged.get("project") or {}),
            "source_mode": "screenshot_and_text",
            "description": text,
        }
        unc = list(merged.get("uncertainties") or [])
        unc.append("workflow: merged requirement text into schema")
        merged["uncertainties"] = unc
        state.schema_json = merged
    else:
        state.schema_json = schema
    state.progress = max(state.progress, 35)
    await _finish(state, "requirement", ctx, output={"has_schema": True})
    return state


async def design_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "design", ctx)
    if not state.schema_json:
        raise ValueError("design requires schema_json")
    design = state.schema_json.get("design") or {}
    state.progress = max(state.progress, 45)
    await _finish(state, "design", ctx, output={"theme": design.get("theme")})
    return state


async def layout_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "layout", ctx)
    if not state.schema_json:
        raise ValueError("layout requires schema_json")
    layout = state.schema_json.get("layout") or {}
    regions = layout.get("regions") or []
    state.progress = max(state.progress, 55)
    await _finish(state, "layout", ctx, output={"region_count": len(regions)})
    return state


async def coding_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "coding", ctx)
    if not state.schema_json:
        raise ValueError("coding requires schema_json")
    result = ctx.generate_project(
        project_id=uuid.UUID(state.project_id),
        schema=state.schema_json,
        run_verify=False,
    )
    state.workspace_path = result.workspace_path
    state.progress = max(state.progress, 75)
    await _finish(
        state,
        "coding",
        ctx,
        output={"workspace_path": result.workspace_path, "file_count": len(result.files)},
    )
    return state


async def data_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "data", ctx)
    # Mock data already emitted by generator; record explicitly.
    state.progress = max(state.progress, 80)
    await _finish(
        state,
        "data",
        ctx,
        output={"note": "mock data generated with project files"},
    )
    return state


async def qa_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "qa", ctx)
    from pathlib import Path

    path = state.workspace_path
    ok = bool(path) and Path(path).joinpath("package.json").exists() and Path(
        path
    ).joinpath("src/views/Screen.vue").exists()
    always_fail = bool((state.input or {}).get("force_qa_always_fail"))
    force_fail = bool((state.input or {}).get("force_qa_fail"))
    if always_fail or (force_fail and state.repair_count < 1):
        ok = False
    if not ok:
        await _finish(
            state,
            "qa",
            ctx,
            status="failed",
            error="qa failed: generated app incomplete",
            output={"ok": False},
        )
        state.error = "qa failed: generated app incomplete"
        return state

    visual_report: dict[str, Any] | None = None
    if bool((state.input or {}).get("run_visual_qa")) and ctx.run_visual_qa is not None:
        visual_report = ctx.run_visual_qa(
            project_id=state.project_id,
            workspace_path=state.workspace_path,
            task_id=state.task_id,
        )
        if not visual_report.get("ok"):
            await _finish(
                state,
                "qa",
                ctx,
                status="failed",
                error=visual_report.get("error") or "visual qa failed",
                output={"ok": False, "visual": visual_report},
            )
            state.error = visual_report.get("error") or "visual qa failed"
            return state

    state.error = None
    state.progress = max(state.progress, 90)
    await _finish(
        state,
        "qa",
        ctx,
        output={"ok": True, "visual": visual_report},
    )
    return state


async def repair_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "repair", ctx)
    state.repair_count += 1
    # Deterministic repair: clear force flag and re-run coding path later
    if isinstance(state.input, dict):
        state.input = {**state.input, "force_qa_fail": False}
    repair_out: dict[str, Any] = {"repair_count": state.repair_count}
    if bool((state.input or {}).get("repair_from_qa")) and state.workspace_path:
        from pathlib import Path

        try:
            from app.services.local_modify import repair_from_qa_issues

            patched = repair_from_qa_issues(
                Path(state.workspace_path),
                (state.input or {}).get("qa_issues"),
            )
            if patched is not None:
                repair_out["patch"] = patched.to_dict()
        except Exception as exc:  # noqa: BLE001 — record, do not swallow silently in status
            repair_out["patch_error"] = str(exc)
    state.error = None
    await _finish(state, "repair", ctx, output=repair_out)
    return state


async def approval_node(state: AgentState, ctx: NodeContext) -> AgentState:
    await _start(state, "approval", ctx)
    state.awaiting_approval = True
    state.status = "awaiting_approval"
    state.progress = max(state.progress, 95)
    await ctx.emit(state, "approval_required", {"task_id": state.task_id})
    await ctx.persist_run(state, "approval")
    approved = await ctx.wait_approval(state.task_id)
    if await ctx.is_cancelled(state.task_id) or state.cancelled:
        state.cancelled = True
        state.status = "cancelled"
        await _finish(state, "approval", ctx, status="failed", error="cancelled")
        return state
    if not approved:
        state.status = "failed"
        state.error = "approval denied or timed out"
        await _finish(state, "approval", ctx, status="failed", error=state.error)
        return state
    state.awaiting_approval = False
    state.progress = 100
    await _finish(state, "approval", ctx, output={"approved": True})
    return state
