from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path


@dataclass
class VerifyResult:
    ok: bool
    steps: list[dict[str, str]]


def _run(cwd: Path, command: list[str], timeout: int) -> dict[str, str]:
    try:
        completed = subprocess.run(
            command,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        return {
            "command": " ".join(command),
            "returncode": str(completed.returncode),
            "stdout_tail": (completed.stdout or "")[-2000:],
            "stderr_tail": (completed.stderr or "")[-2000:],
            "ok": "true" if completed.returncode == 0 else "false",
        }
    except subprocess.TimeoutExpired as exc:
        return {
            "command": " ".join(command),
            "returncode": "timeout",
            "stdout_tail": "",
            "stderr_tail": str(exc),
            "ok": "false",
        }


def verify_generated_app(app_dir: Path, *, skip_if_no_pnpm: bool = True) -> VerifyResult:
    pnpm = shutil.which("pnpm")
    if not pnpm:
        if skip_if_no_pnpm:
            return VerifyResult(
                ok=False,
                steps=[{"command": "pnpm", "ok": "false", "stderr_tail": "pnpm not found"}],
            )
        raise RuntimeError("pnpm not found")

    steps: list[dict[str, str]] = []
    # Whitelisted commands only; cwd is the generated app.
    for command, timeout in (
        ([pnpm, "install"], 300),
        ([pnpm, "typecheck"], 180),
        ([pnpm, "build"], 300),
    ):
        result = _run(app_dir, command, timeout)
        steps.append(result)
        if result["ok"] != "true":
            return VerifyResult(ok=False, steps=steps)
    return VerifyResult(ok=True, steps=steps)
