from __future__ import annotations

from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class ErrorCodes:
    OK = 0
    BAD_REQUEST = 40000
    NOT_FOUND = 40400
    CONFLICT = 40900
    PAYLOAD_TOO_LARGE = 41300
    UNSUPPORTED_MEDIA = 41500
    INTERNAL = 50000


class ApiResponse(BaseModel, Generic[T]):
    code: int = Field(description="0 means success")
    message: str = "success"
    data: T | None = None
    request_id: str


class ApiError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: int = ErrorCodes.BAD_REQUEST,
        status_code: int = 400,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
