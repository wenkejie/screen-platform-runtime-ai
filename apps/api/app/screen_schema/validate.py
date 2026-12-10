from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from pydantic import ValidationError

from app.screen_schema.models import ScreenSchemaDoc


@dataclass
class ValidationIssue:
    path: str
    message: str


@dataclass
class ValidateResult:
    ok: bool
    data: dict[str, Any] | None = None
    errors: list[ValidationIssue] | None = None


def _loc_to_path(loc: tuple[Any, ...]) -> str:
    if not loc:
        return "(root)"
    return ".".join(str(part) for part in loc)


def validate_screen_schema(payload: Any) -> ValidateResult:
    try:
        doc = ScreenSchemaDoc.model_validate(payload)
        return ValidateResult(ok=True, data=doc.model_dump(mode="json"))
    except ValidationError as exc:
        errors = [
            ValidationIssue(path=_loc_to_path(err["loc"]), message=err["msg"])
            for err in exc.errors()
        ]
        return ValidateResult(ok=False, errors=errors)
    except ValueError as exc:
        return ValidateResult(
            ok=False,
            errors=[ValidationIssue(path="(root)", message=str(exc))],
        )
