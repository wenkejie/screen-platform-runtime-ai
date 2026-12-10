from __future__ import annotations

import asyncio
import logging
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select

from agent.graph.workflow import run_workflow
from agent.nodes.base import NodeContext
from agent.state.schema import AgentState, WorkflowEvent
from app.db import get_engine
from app.models import AgentMessage, AgentRun, Approval, Project, Task
from app.services.model_router import AnalyzeContext, get_model_router
from app.services.project_generator import generate_project
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

logger = logging.getLogger(__name__)

_event_queues: dict[str, asyncio.Queue[WorkflowEvent]] = defaultdict(asyncio.Queue)
_approval_events: dict[str, asyncio.Event] = {}
_approval_results: dict[str, bool] = {}
_cancel_flags: set[str] = set()
_states: dict[str, AgentState] = {}
_background_tasks: set[asyncio.Task[Any]] = set()


def _session_factory() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def _emit(state: AgentState, event: str, data: dict[str, Any]) -> None:
    evt = WorkflowEvent(id=len(state.events) + 1, event=event, data=data)
    state.events.append(evt)
    await _event_queues[state.task_id].put(evt)
    # Persist lightweight message on latest agent run if any
    try:
        factory = _session_factory()
        async with factory() as session:
            task_uuid = uuid.UUID(state.task_id)
            run = await session.scalar(
                select(AgentRun)
                .where(AgentRun.task_id == task_uuid)
                .order_by(AgentRun.started_at.desc().nulls_last())
                .limit(1)
            )
            if run is not None:
                session.add(
                    AgentMessage(
                        agent_run_id=run.id,
                        role="system",
                        content=event,
                        metadata_={"data": data, "event_id": evt.id},
                    )
                )
                await session.commit()
    except Exception:
        logger.exception("persist event message failed")


async def _persist_task(state: AgentState) -> None:
    factory = _session_factory()
    async with factory() as session:
        task = await session.get(Task, uuid.UUID(state.task_id))
        if task is None:
            return
        task.status = state.status
        task.progress = state.progress
        task.error_message = state.error
        task.output = {
            "workspace_path": state.workspace_path,
            "schema_json": state.schema_json,
            "repair_count": state.repair_count,
            "awaiting_approval": state.awaiting_approval,
            "runs": {k: v.model_dump() for k, v in state.runs.items()},
            "events": [e.model_dump() for e in state.events[-50:]],
        }
        if state.status == "running" and task.started_at is None:
            task.started_at = datetime.now(timezone.utc)
        if state.status in {"succeeded", "failed", "cancelled"}:
            task.completed_at = datetime.now(timezone.utc)
        await session.commit()


async def _persist_run(state: AgentState, agent_name: str) -> None:
    run_state = state.runs.get(agent_name)
    if run_state is None:
        return
    factory = _session_factory()
    async with factory() as session:
        task_uuid = uuid.UUID(state.task_id)
        existing = await session.scalar(
            select(AgentRun).where(
                AgentRun.task_id == task_uuid,
                AgentRun.agent_name == agent_name,
                AgentRun.status == "running",
            )
        )
        if existing is None and run_state.status == "running":
            row = AgentRun(
                task_id=task_uuid,
                agent_name=agent_name,
                model_name="mock",
                status="running",
                input={"task_id": state.task_id},
                output={},
                started_at=datetime.now(timezone.utc),
            )
            session.add(row)
        else:
            row = existing
            if row is None:
                row = AgentRun(
                    task_id=task_uuid,
                    agent_name=agent_name,
                    model_name="mock",
                    status=run_state.status,
                    input={},
                    output=run_state.output,
                    error_message=run_state.error,
                    duration_ms=run_state.duration_ms,
                    started_at=datetime.now(timezone.utc),
                    completed_at=datetime.now(timezone.utc),
                )
                session.add(row)
            else:
                row.status = run_state.status
                row.output = run_state.output
                row.error_message = run_state.error
                row.duration_ms = run_state.duration_ms
                if run_state.status != "running":
                    row.completed_at = datetime.now(timezone.utc)
        await session.commit()
    await _persist_task(state)


async def _is_cancelled(task_id: str) -> bool:
    if task_id in _cancel_flags:
        return True
    factory = _session_factory()
    async with factory() as session:
        task = await session.get(Task, uuid.UUID(task_id))
        return bool(task and task.status == "cancelled")


async def _wait_approval(task_id: str, timeout: float = 600.0) -> bool:
    event = _approval_events.setdefault(task_id, asyncio.Event())
    try:
        await asyncio.wait_for(event.wait(), timeout=timeout)
    except asyncio.TimeoutError:
        return False
    return _approval_results.get(task_id, False)


def _analyze_text(**kwargs: Any) -> dict[str, Any]:
    ctx = AnalyzeContext(
        project_name=kwargs["project_name"],
        source_mode=kwargs.get("source_mode") or "text",
        canvas_width=kwargs.get("canvas_width") or 1920,
        canvas_height=kwargs.get("canvas_height") or 1080,
        text=kwargs.get("text"),
        asset_id=kwargs.get("asset_id"),
        instructions=kwargs.get("instructions"),
    )
    return get_model_router().analyze(ctx)


def _analyze_screenshot(**kwargs: Any) -> dict[str, Any]:
    mode = kwargs.get("source_mode") or "screenshot"
    ctx = AnalyzeContext(
        project_name=kwargs["project_name"],
        source_mode=mode if mode != "text" else "screenshot",
        canvas_width=kwargs.get("canvas_width") or 1920,
        canvas_height=kwargs.get("canvas_height") or 1080,
        text=kwargs.get("text"),
        asset_id=kwargs.get("asset_id"),
        instructions=kwargs.get("instructions"),
    )
    return get_model_router().analyze(ctx)


def _run_visual_qa(**kwargs: Any) -> dict[str, Any]:
    from datetime import datetime, timezone
    from pathlib import Path

    from app.config import get_settings
    from app.services.qa_runner import qa_out_dir, run_qa_sync
    from app.storage import assert_under_storage, resolve_storage_root

    cfg = get_settings()
    project_id = uuid.UUID(str(kwargs["project_id"]))
    workspace = Path(kwargs["workspace_path"])
    app_dir = assert_under_storage(workspace.resolve(), cfg)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    out_dir = assert_under_storage(qa_out_dir(project_id, cfg) / stamp, cfg)
    workspace_root = assert_under_storage(
        resolve_storage_root(cfg) / "workspaces" / str(project_id),
        cfg,
    )
    return run_qa_sync(
        app_dir=app_dir,
        out_dir=out_dir,
        reference_image=None,
        run_install=True,
        run_build=True,
        run_typecheck=False,
        skip_browser=bool(kwargs.get("skip_browser", False)),
        port=int(kwargs.get("port") or 5175),
        workspace_root=workspace_root,
    )


def build_node_context() -> NodeContext:
    return NodeContext(
        analyze_text=_analyze_text,
        analyze_screenshot=_analyze_screenshot,
        generate_project=lambda **kw: generate_project(
            kw["project_id"], kw["schema"], run_verify=kw.get("run_verify", False)
        ),
        emit=_emit,
        persist_run=_persist_run,
        is_cancelled=_is_cancelled,
        wait_approval=_wait_approval,
        run_visual_qa=_run_visual_qa,
    )


async def create_and_start_task(
    *,
    project_id: uuid.UUID,
    source_mode: str,
    text: str | None,
    asset_id: str | None,
    instructions: str | None,
    force_qa_fail: bool = False,
    force_qa_always_fail: bool = False,
    run_visual_qa: bool = False,
) -> AgentState:
    factory = _session_factory()
    async with factory() as session:
        project = await session.get(Project, project_id)
        if project is None:
            raise ValueError("project not found")
        task = Task(
            project_id=project_id,
            task_type="generation",
            status="pending",
            input={
                "source_mode": source_mode,
                "text": text,
                "asset_id": asset_id,
                "instructions": instructions,
                "force_qa_fail": force_qa_fail,
                "force_qa_always_fail": force_qa_always_fail,
                "run_visual_qa": run_visual_qa,
            },
            output={},
            progress=0,
        )
        session.add(task)
        await session.commit()
        await session.refresh(task)
        project_name = project.name
        task_id = str(task.id)

    state = AgentState(
        task_id=task_id,
        project_id=str(project_id),
        project_name=project_name,
        source_mode=source_mode,  # type: ignore[arg-type]
        input={
            "text": text,
            "asset_id": asset_id,
            "instructions": instructions,
            "force_qa_fail": force_qa_fail,
            "force_qa_always_fail": force_qa_always_fail,
            "run_visual_qa": run_visual_qa,
        },
        status="pending",
    )
    _states[task_id] = state
    _approval_events[task_id] = asyncio.Event()

    async def _runner() -> None:
        try:
            ctx = build_node_context()
            final = await run_workflow(state, ctx)
            _states[task_id] = final
            await _persist_task(final)
        except Exception:
            logger.exception("background workflow crashed")
            state.status = "failed"
            state.error = "workflow crashed"
            await _persist_task(state)

    task_obj = asyncio.create_task(_runner())
    _background_tasks.add(task_obj)
    task_obj.add_done_callback(_background_tasks.discard)
    return state


def get_state(task_id: str) -> AgentState | None:
    return _states.get(task_id)


async def load_task_state(task_id: str) -> AgentState | None:
    cached = _states.get(task_id)
    if cached:
        return cached
    factory = _session_factory()
    async with factory() as session:
        task = await session.get(Task, uuid.UUID(task_id))
        if task is None:
            return None
        output = task.output or {}
        state = AgentState(
            task_id=str(task.id),
            project_id=str(task.project_id),
            status=task.status,  # type: ignore[arg-type]
            source_mode=(task.input or {}).get("source_mode") or "text",
            input=task.input or {},
            schema_json=output.get("schema_json"),
            workspace_path=output.get("workspace_path"),
            repair_count=int(output.get("repair_count") or 0),
            error=task.error_message,
            awaiting_approval=bool(output.get("awaiting_approval")),
            progress=task.progress,
            events=[WorkflowEvent.model_validate(e) for e in (output.get("events") or [])],
        )
        _states[task_id] = state
        return state


async def cancel_task(task_id: str) -> AgentState | None:
    _cancel_flags.add(task_id)
    state = await load_task_state(task_id)
    if state:
        state.cancelled = True
        state.status = "cancelled"
        await _persist_task(state)
        # Unblock approval waiters
        event = _approval_events.setdefault(task_id, asyncio.Event())
        _approval_results[task_id] = False
        event.set()
    return state


async def approve_task(task_id: str, approved: bool = True) -> AgentState | None:
    state = await load_task_state(task_id)
    factory = _session_factory()
    async with factory() as session:
        task = await session.get(Task, uuid.UUID(task_id))
        if task is None:
            return None
        session.add(
            Approval(
                task_id=task.id,
                status="approved" if approved else "rejected",
                comment="api approve",
                reviewed_at=datetime.now(timezone.utc),
            )
        )
        await session.commit()
    _approval_results[task_id] = approved
    event = _approval_events.setdefault(task_id, asyncio.Event())
    event.set()
    return state


def event_queue(task_id: str) -> asyncio.Queue[WorkflowEvent]:
    return _event_queues[task_id]
