"""Helpers for invoking real UGC OS local tools (node scripts, controller)."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Optional


def find_repo_root(start: Optional[str] = None) -> Path:
    # Prefer explicit env, then walk up from cwd/start
    env = os.environ.get("UGCOS_REPO_ROOT")
    if env:
        p = Path(env).expanduser().resolve()
        if p.exists():
            return p
    cur = Path(start or os.getcwd()).resolve()
    for p in [cur, *cur.parents]:
        if (p / "package.json").exists() and (p / "src" / "index.ts").exists():
            return p
    # fallback: known location
    known = Path("/home/kaishinglo/ugc-affiliate-creator-clipping-os")
    if known.exists():
        return known
    return cur


def find_node() -> str:
    node = shutil.which("node")
    if not node:
        raise RuntimeError(
            "node not found in PATH. Install Node.js (>=22) to use UGC OS controller commands."
        )
    return node


def run_controller(args: list[str], repo_root: Optional[Path] = None, timeout: float = 120.0) -> dict:
    root = repo_root or find_repo_root()
    script = root / "scripts" / "master-execution-controller.mjs"
    if not script.exists():
        raise RuntimeError(f"Master controller not found: {script}")
    node = find_node()
    cmd = [node, str(script), *args]
    proc = subprocess.run(cmd, cwd=str(root), capture_output=True, text=True, timeout=timeout)
    out = {
        "command": cmd,
        "cwd": str(root),
        "returncode": proc.returncode,
        "stdout": proc.stdout,
        "stderr": proc.stderr,
    }
    # try to parse json if stdout looks like json
    s = proc.stdout.strip()
    if s.startswith("{") or s.startswith("["):
        try:
            out["json"] = json.loads(s)
        except Exception:
            pass
    if proc.returncode != 0:
        # still return structured result; caller decides
        out["error"] = (proc.stderr.strip() or proc.stdout.strip() or f"exit {proc.returncode}")[:4000]
    return out


def run_npm_script(script: str, repo_root: Optional[Path] = None, timeout: float = 300.0) -> dict:
    root = repo_root or find_repo_root()
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("npm not found in PATH")
    cmd = [npm, "run", script]
    proc = subprocess.run(cmd, cwd=str(root), capture_output=True, text=True, timeout=timeout)
    return {
        "command": cmd,
        "cwd": str(root),
        "returncode": proc.returncode,
        "stdout": proc.stdout[-8000:],
        "stderr": proc.stderr[-8000:],
    }


def read_json_file(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def master_state_path(repo_root: Optional[Path] = None) -> Path:
    root = repo_root or find_repo_root()
    return root / "UGC_OS_MASTER_EXECUTION_STATE.json"


def read_master_state(repo_root: Optional[Path] = None) -> dict:
    p = master_state_path(repo_root)
    if not p.exists():
        raise RuntimeError(f"Master execution state not found: {p}")
    data = read_json_file(p)
    if not isinstance(data, dict):
        raise RuntimeError(f"Master execution state must be a JSON object: {p}")
    return data


def summarize_master_state(state: dict) -> dict:
    tasks = state.get("tasks") if isinstance(state.get("tasks"), list) else []
    blocked = []
    not_started = []
    in_progress = []
    verified = []
    impl_unverified = []
    owner_approval = []
    for t in tasks:
        if not isinstance(t, dict):
            continue
        status = t.get("status")
        item = {
            "id": t.get("id"),
            "status": status,
            "priority": t.get("priority"),
            "phase": t.get("phase") or t.get("bulkId"),
            "title": t.get("title"),
            "ownerApprovalRequired": t.get("ownerApprovalRequired", False),
        }
        if status == "BLOCKED":
            blocked.append(item)
        elif status == "NOT_STARTED":
            not_started.append(item)
        elif status == "IN_PROGRESS":
            in_progress.append(item)
        elif status == "VERIFIED_PASS":
            verified.append(item)
        elif status == "IMPLEMENTED_UNVERIFIED":
            impl_unverified.append(item)
        elif status == "OWNER_APPROVAL_REQUIRED":
            owner_approval.append(item)
    return {
        "taskCount": len(tasks),
        "verifiedPass": len(verified),
        "implementedUnverified": len(impl_unverified),
        "notStarted": len(not_started),
        "inProgress": len(in_progress),
        "blocked": len(blocked),
        "ownerApprovalRequired": len(owner_approval),
        "nextActionable": [t for t in not_started[:10]],
        "blockedTasks": [t for t in blocked[:10]],
        "inProgressTasks": in_progress,
    }


def find_node_bin(repo_root: Path, bin_name: str) -> Optional[Path]:
    # Termux/Android environments may have non-executable .bin entries; prefer JS entrypoints.
    candidates = [
        repo_root / "node_modules" / ".bin" / bin_name,
        repo_root / "node_modules" / "typescript" / "bin" / "tsc" if bin_name == "tsc" else None,
        repo_root / "node_modules" / "eslint" / "bin" / "eslint.js" if bin_name == "eslint" else None,
        repo_root / "node_modules" / "vitest" / "vitest.mjs" if bin_name == "vitest" else None,
        repo_root / "node_modules" / "prisma" / "build" / "index.js" if bin_name == "prisma" else None,
    ]
    for c in candidates:
        if c and c.exists():
            return c
    return None


def run_quality_gate(name: str, repo_root: Optional[Path] = None, timeout: float = 600.0) -> dict:
    root = repo_root or find_repo_root()
    node = find_node()
    gates: dict[str, list[str]] = {
        "typecheck": [node, str(root / "node_modules" / "typescript" / "bin" / "tsc"), "--noEmit", "-p", "tsconfig.json"],
        "lint": [node, str(root / "node_modules" / "eslint" / "bin" / "eslint.js"), "."],
        "build": [node, str(root / "node_modules" / "typescript" / "bin" / "tsc"), "-p", "tsconfig.json"],
        "test": [node, str(root / "node_modules" / "vitest" / "vitest.mjs"), "run"],
        "controller-validate": [node, str(root / "scripts" / "validate-master-execution-state.mjs")],
        "controller-selftest": [node, str(root / "scripts" / "master-execution-controller.selftest.mjs")],
    }
    if name not in gates:
        raise RuntimeError(f"Unknown quality gate: {name}. Known: {', '.join(sorted(gates))}")
    cmd = gates[name]
    # sanity check main script exists
    script = Path(cmd[1])
    if not script.exists():
        raise RuntimeError(f"Gate script not found for {name}: {script}")
    proc = subprocess.run(cmd, cwd=str(root), capture_output=True, text=True, timeout=timeout)
    return {
        "gate": name,
        "command": cmd,
        "cwd": str(root),
        "returncode": proc.returncode,
        "stdout": proc.stdout[-12000:],
        "stderr": proc.stderr[-12000:],
        "ok": proc.returncode == 0,
    }


def list_quality_gates() -> list[dict]:
    return [
        {"name": "typecheck", "description": "TypeScript noEmit check (node entrypoint)"},
        {"name": "lint", "description": "ESLint (node entrypoint)"},
        {"name": "build", "description": "TypeScript build (tsc -p tsconfig.json)"},
        {"name": "test", "description": "Vitest run (node entrypoint)"},
        {"name": "controller-validate", "description": "Validate master execution state"},
        {"name": "controller-selftest", "description": "Master controller selftest"},
    ]
