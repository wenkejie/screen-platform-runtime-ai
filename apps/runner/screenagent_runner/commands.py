from __future__ import annotations

import shutil
import subprocess
import time
from dataclasses import asdict, dataclass
from enum import Enum
from pathlib import Path
from typing import Any

from screenagent_runner.workspace import WorkspaceError, assert_app_dir


class AllowedCommand(str, Enum):
    INSTALL = "install"
    TYPECHECK = "typecheck"
    BUILD = "build"
    PREVIEW = "preview"


# Fixed argv templates only — never interpolate model-generated shell.
_COMMAND_TEMPLATES: dict[AllowedCommand, tuple[str, ...]] = {
    AllowedCommand.INSTALL: ("install",),
    AllowedCommand.TYPECHECK: ("typecheck",),
    AllowedCommand.BUILD: ("build",),
    AllowedCommand.PREVIEW: ("preview", "--host", "0.0.0.0", "--port", "{port}"),
}

_DEFAULT_TIMEOUTS: dict[AllowedCommand, int] = {
    AllowedCommand.INSTALL: 300,
    AllowedCommand.TYPECHECK: 180,
    AllowedCommand.BUILD: 300,
    AllowedCommand.PREVIEW: 30,
}


@dataclass
class CommandResult:
    name: str
    command: list[str]
    returncode: int | str
    ok: bool
    duration_ms: int
    stdout_tail: str = ""
    stderr_tail: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _pnpm_bin() -> str:
    pnpm = shutil.which("pnpm")
    if not pnpm:
        raise WorkspaceError("pnpm not found on PATH")
    return pnpm


def build_argv(
    name: AllowedCommand,
    *,
    port: int = 5175,
) -> list[str]:
    if name not in _COMMAND_TEMPLATES:
        raise WorkspaceError(f"command not allowed: {name}")
    template = _COMMAND_TEMPLATES[name]
    args = [part.format(port=port) if "{port}" in part else part for part in template]
    return [_pnpm_bin(), *args]


def run_whitelisted(
    app_dir: Path,
    name: AllowedCommand,
    *,
    timeout: int | None = None,
    port: int = 5175,
    workspace_root: Path | None = None,
) -> CommandResult:
    cwd = assert_app_dir(app_dir, workspace_root)
    argv = build_argv(name, port=port)
    limit = timeout if timeout is not None else _DEFAULT_TIMEOUTS[name]
    started = time.perf_counter()
    try:
        completed = subprocess.run(
            argv,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=limit,
            check=False,
        )
        duration_ms = int((time.perf_counter() - started) * 1000)
        return CommandResult(
            name=name.value,
            command=argv,
            returncode=completed.returncode,
            ok=completed.returncode == 0,
            duration_ms=duration_ms,
            stdout_tail=(completed.stdout or "")[-2000:],
            stderr_tail=(completed.stderr or "")[-2000:],
        )
    except subprocess.TimeoutExpired as exc:
        duration_ms = int((time.perf_counter() - started) * 1000)
        return CommandResult(
            name=name.value,
            command=argv,
            returncode="timeout",
            ok=False,
            duration_ms=duration_ms,
            stdout_tail="",
            stderr_tail=str(exc)[-2000:],
        )
