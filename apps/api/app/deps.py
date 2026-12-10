from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.models import User
from app.schemas.common import ApiError, ErrorCodes

LOCAL_DEV_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000001")

SessionDep = Annotated[AsyncSession, Depends(get_session)]


def get_request_id(request: Request) -> str:
    rid = getattr(request.state, "request_id", None)
    if isinstance(rid, str) and rid:
        return rid
    return str(uuid.uuid4())


RequestIdDep = Annotated[str, Depends(get_request_id)]


async def get_local_dev_user(session: SessionDep) -> User:
    result = await session.execute(select(User).where(User.id == LOCAL_DEV_USER_ID))
    user = result.scalar_one_or_none()
    if user is None:
        user = User(
            id=LOCAL_DEV_USER_ID,
            username="local-dev",
            email="local-dev@screenagent.local",
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
    return user


LocalUserDep = Annotated[User, Depends(get_local_dev_user)]


def require_project_id(project_id: uuid.UUID) -> uuid.UUID:
    return project_id


async def load_project_or_404(session: AsyncSession, project_id: uuid.UUID):
    from app.models import Project

    result = await session.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if project is None:
        raise ApiError("project not found", code=ErrorCodes.NOT_FOUND, status_code=404)
    return project
