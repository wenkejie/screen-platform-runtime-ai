from __future__ import annotations

import asyncio
import json
import uuid

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.deps import RequestIdDep, SessionDep, load_project_or_404
from app.schemas.common import ApiError, ApiResponse, ErrorCodes
from app.schemas.generation_tasks import (
    ApproveRequest,
    ArtifactsRead,
    CreateGenerationTaskRequest,
    GenerationTaskRead,
)
from app.services import workflow_runtime as runtime

router = APIRouter(tags=["generation"])


def ok(data, request_id: str) -> ApiResponse:
    return ApiResponse(code=ErrorCodes.OK, message="success", data=data, request_id=request_id)


def _to_read(state) -> GenerationTaskRead:
    return GenerationTaskRead(
        id=state.task_id,
        project_id=state.project_id,
        status=state.status,
        progress=state.progress,
        source_mode=state.source_mode,
        workspace_path=state.workspace_path,
        error=state.error,
        awaiting_approval=state.awaiting_approval,
        repair_count=state.repair_count,
        runs={k: v.model_dump() for k, v in state.runs.items()},
        events=[e.model_dump() for e in state.events],
    )


@router.post("/generation/tasks", response_model=ApiResponse[GenerationTaskRead])
async def create_generation_task(
    body: CreateGenerationTaskRequest,
    session: SessionDep,
    request_id: RequestIdDep,
) -> ApiResponse[GenerationTaskRead]:
    await load_project_or_404(session, body.project_id)
    if body.source_mode in ("text", "screenshot_and_text") and not (body.text or "").strip():
        raise ApiError("text required", code=ErrorCodes.BAD_REQUEST)
    if body.source_mode in ("screenshot", "screenshot_and_text") and body.asset_id is None:
        raise ApiError("asset_id required for screenshot modes", code=ErrorCodes.BAD_REQUEST)

    state = await runtime.create_and_start_task(
        project_id=body.project_id,
        source_mode=body.source_mode,
        text=body.text,
        asset_id=str(body.asset_id) if body.asset_id else None,
        instructions=body.instructions,
        force_qa_fail=body.force_qa_fail,
        force_qa_always_fail=body.force_qa_always_fail,
        run_visual_qa=body.run_visual_qa,
    )
    return ok(_to_read(state), request_id)


@router.get("/generation/tasks/{task_id}", response_model=ApiResponse[GenerationTaskRead])
async def get_generation_task(
    task_id: uuid.UUID,
    request_id: RequestIdDep,
) -> ApiResponse[GenerationTaskRead]:
    state = await runtime.load_task_state(str(task_id))
    if state is None:
        raise ApiError("task not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(_to_read(state), request_id)


@router.post("/generation/tasks/{task_id}/cancel", response_model=ApiResponse[GenerationTaskRead])
async def cancel_generation_task(
    task_id: uuid.UUID,
    request_id: RequestIdDep,
) -> ApiResponse[GenerationTaskRead]:
    state = await runtime.cancel_task(str(task_id))
    if state is None:
        raise ApiError("task not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(_to_read(state), request_id)


@router.post("/generation/tasks/{task_id}/approve", response_model=ApiResponse[GenerationTaskRead])
async def approve_generation_task(
    task_id: uuid.UUID,
    body: ApproveRequest,
    request_id: RequestIdDep,
) -> ApiResponse[GenerationTaskRead]:
    state = await runtime.approve_task(str(task_id), approved=body.approve)
    if state is None:
        raise ApiError("task not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    # Give workflow a moment to resume
    for _ in range(50):
        current = runtime.get_state(str(task_id)) or state
        if current.status in {"succeeded", "failed", "cancelled"} or not current.awaiting_approval:
            return ok(_to_read(current), request_id)
        await asyncio.sleep(0.05)
    current = runtime.get_state(str(task_id)) or state
    return ok(_to_read(current), request_id)


@router.get(
    "/generation/tasks/{task_id}/artifacts",
    response_model=ApiResponse[ArtifactsRead],
)
async def get_artifacts(
    task_id: uuid.UUID,
    request_id: RequestIdDep,
) -> ApiResponse[ArtifactsRead]:
    state = await runtime.load_task_state(str(task_id))
    if state is None:
        raise ApiError("task not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return ok(
        ArtifactsRead(workspace_path=state.workspace_path, schema_json=state.schema_json),
        request_id,
    )


@router.get("/tasks/{task_id}/events")
async def task_events_sse(task_id: uuid.UUID) -> StreamingResponse:
    tid = str(task_id)
    state = await runtime.load_task_state(tid)
    if state is None:
        raise ApiError("task not found", code=ErrorCodes.NOT_FOUND, status_code=404)

    queue = runtime.event_queue(tid)

    async def gen():
        snapshot = runtime.get_state(tid) or state
        # Replay existing events
        for evt in list(snapshot.events):
            payload = json.dumps(evt.data, ensure_ascii=False)
            yield f"id: {evt.id}\nevent: {evt.event}\ndata: {payload}\n\n"
        last_id = snapshot.events[-1].id if snapshot.events else 0
        if snapshot.status in {"succeeded", "failed", "cancelled"}:
            return
        while True:
            current = runtime.get_state(tid) or snapshot
            if current.status in {"succeeded", "failed", "cancelled"} and queue.empty():
                break
            try:
                evt = await asyncio.wait_for(queue.get(), timeout=1.0)
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"
                current = runtime.get_state(tid) or snapshot
                if current.status in {"succeeded", "failed", "cancelled"}:
                    break
                continue
            if evt.id <= last_id:
                continue
            last_id = evt.id
            payload = json.dumps(evt.data, ensure_ascii=False)
            yield f"id: {evt.id}\nevent: {evt.event}\ndata: {payload}\n\n"
            if evt.event in {"task_completed", "task_failed", "task_cancelled"}:
                break

    return StreamingResponse(gen(), media_type="text/event-stream")