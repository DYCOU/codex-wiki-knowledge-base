#!/usr/bin/env python3
import argparse
import os
import shutil
import signal
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path


DEFAULT_OPENCLAW_DIR = Path.home() / ".openclaw" / "openclaw-weixin"


def list_processes():
    try:
        output = subprocess.check_output(["ps", "-ax", "-o", "pid=,command="], text=True)
    except subprocess.CalledProcessError:
        return []

    processes = []
    for line in output.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            pid_text, command = line.split(None, 1)
        except ValueError:
            continue
        processes.append((int(pid_text), command))
    return processes


def process_cwd(pid: int):
    try:
        output = subprocess.check_output(
            ["lsof", "-a", "-p", str(pid), "-d", "cwd", "-Fn"],
            stderr=subprocess.DEVNULL,
            text=True,
        )
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None

    for line in output.splitlines():
        if line.startswith("n"):
            try:
                return Path(line[1:]).resolve()
            except OSError:
                return None
    return None


def is_bridge_process(pid: int, command: str, bridge_root: Path):
    if pid == os.getpid():
        return False
    if str(bridge_root) in command:
        return True

    cwd = process_cwd(pid)
    if cwd != bridge_root:
        return False

    return "node src/main.js" in command or "codex app-server --listen stdio" in command


def bridge_processes(bridge_root: Path):
    return [
        (pid, command)
        for pid, command in list_processes()
        if is_bridge_process(pid, command, bridge_root)
    ]


def stop_bridge_processes(bridge_root: Path, sig):
    for pid, command in bridge_processes(bridge_root):
        print(f"[wechat-codex-login] stopping pid={pid}: {command}")
        try:
            os.kill(pid, sig)
        except ProcessLookupError:
            pass


def wait_for_exit(bridge_root: Path, timeout_seconds=10):
    deadline = datetime.now().timestamp() + timeout_seconds
    while datetime.now().timestamp() < deadline:
        if not bridge_processes(bridge_root):
            return True
        time.sleep(0.2)
    return False


def rotate_login_cache(openclaw_dir: Path) -> None:
    if not openclaw_dir.exists():
        openclaw_dir.mkdir(parents=True, exist_ok=True)
        return
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    backup = openclaw_dir.with_name(f"{openclaw_dir.name}.bak-{stamp}")
    shutil.move(str(openclaw_dir), str(backup))
    openclaw_dir.mkdir(parents=True, exist_ok=True)
    print(f"[wechat-codex-login] archived old login state to {backup}")


def main():
    parser = argparse.ArgumentParser(description="Restart the WeChat-Codex bridge with a fresh QR login.")
    parser.add_argument("--bridge-root", required=True)
    parser.add_argument("--knowledge-root", required=True)
    parser.add_argument("--openclaw-dir", default=str(DEFAULT_OPENCLAW_DIR))
    parser.add_argument("--workspace-root", default="")
    args = parser.parse_args()

    bridge_root = Path(args.bridge_root).expanduser().resolve()
    knowledge_root = Path(args.knowledge_root).expanduser().resolve()
    openclaw_dir = Path(args.openclaw_dir).expanduser().resolve()
    workspace_root = Path(args.workspace_root).expanduser().resolve() if args.workspace_root else bridge_root

    if not bridge_root.exists():
        print(f"[wechat-codex-login] bridge root not found: {bridge_root}", file=sys.stderr)
        return 1
    if not knowledge_root.exists():
        print(f"[wechat-codex-login] knowledge root not found: {knowledge_root}", file=sys.stderr)
        return 1

    print("[wechat-codex-login] stopping any running bridge for this project...")
    stop_bridge_processes(bridge_root, signal.SIGINT)
    if not wait_for_exit(bridge_root, timeout_seconds=10):
        stop_bridge_processes(bridge_root, signal.SIGKILL)
        wait_for_exit(bridge_root, timeout_seconds=5)

    print("[wechat-codex-login] resetting cached WeChat login state...")
    rotate_login_cache(openclaw_dir)

    print(f"[wechat-codex-login] starting bridge in {bridge_root}...")
    env = os.environ.copy()
    env["WECHAT_CODEX_CWD"] = str(workspace_root)
    env["WECHAT_CODEX_KB_CWD"] = str(knowledge_root)
    env.setdefault("WECHAT_CODEX_INGEST_TIMEOUT_MS", "600000")

    proc = subprocess.Popen(["node", "src/main.js"], cwd=str(bridge_root), env=env)

    try:
        return proc.wait()
    except KeyboardInterrupt:
        proc.send_signal(signal.SIGINT)
        return proc.wait()


if __name__ == "__main__":
    raise SystemExit(main())
