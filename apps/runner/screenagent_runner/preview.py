from __future__ import annotations

import os
import signal
import socket
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

from screenagent_runner.commands import AllowedCommand, build_argv
from screenagent_runner.workspace import assert_app_dir


@dataclass
class PreviewServer:
    process: subprocess.Popen[str]
    port: int
    base_url: str

    def stop(self) -> None:
        proc = self.process
        if proc.poll() is not None:
            return
        try:
            os.killpg(proc.pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError, OSError):
            proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError, OSError):
                proc.kill()
            proc.wait(timeout=5)


def _port_open(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.3)
        return sock.connect_ex((host, port)) == 0


def start_preview(
    app_dir: Path,
    *,
    port: int = 5175,
    ready_timeout: float = 45.0,
    workspace_root: Path | None = None,
) -> PreviewServer:
    cwd = assert_app_dir(app_dir, workspace_root)
    argv = build_argv(AllowedCommand.PREVIEW, port=port)
    proc = subprocess.Popen(
        argv,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        start_new_session=True,
    )
    deadline = time.monotonic() + ready_timeout
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            out = ""
            if proc.stdout:
                out = proc.stdout.read()[-2000:]
            raise RuntimeError(f"preview exited early code={proc.returncode}: {out}")
        if _port_open(port):
            return PreviewServer(
                process=proc,
                port=port,
                base_url=f"http://127.0.0.1:{port}/",
            )
        time.sleep(0.25)
    PreviewServer(process=proc, port=port, base_url="").stop()
    raise TimeoutError(f"preview did not become ready on port {port}")
