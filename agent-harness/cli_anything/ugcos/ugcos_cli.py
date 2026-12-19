"""CLI harness for UGC OS - stateful command-line interface for agents and operators."""
from __future__ import annotations

import json
import os
import sys
from typing import Any, Optional

import click

from cli_anything.ugcos.core.api import APIError, UgcOsClient
from cli_anything.ugcos.core.session import Session, SessionStore
from cli_anything.ugcos.utils.repl_skin import ReplSkin
from cli_anything.ugcos.utils.ugcos_backend import (find_repo_root, run_controller, run_npm_script, read_master_state, summarize_master_state, master_state_path, run_quality_gate, list_quality_gates)

SKIN = ReplSkin("ugcos", version="1.0.0")


def _json_out(ctx: click.Context) -> bool:
    return bool(ctx.obj and ctx.obj.get("json"))


def _store(ctx: click.Context) -> SessionStore:
    return ctx.obj["store"]


def _session(ctx: click.Context) -> Session:
    return ctx.obj["session"]


def _save(ctx: click.Context) -> None:
    _store(ctx).save(_session(ctx))


def _client(ctx: click.Context) -> UgcOsClient:
    s = _session(ctx)
    return UgcOsClient(base_url=s.base_url, token=s.token, workspace_id=s.workspace_id)


def emit(ctx: click.Context, data: Any, *, ok: bool = True) -> None:
    if _json_out(ctx):
        click.echo(json.dumps({"ok": ok, "data": data}, ensure_ascii=False))
    else:
        if isinstance(data, (dict, list)):
            click.echo(json.dumps(data, indent=2, ensure_ascii=False))
        else:
            click.echo(str(data))


def fail(ctx: click.Context, message: str, *, code: int = 1, payload: Any = None) -> None:
    if _json_out(ctx):
        click.echo(json.dumps({"ok": False, "error": message, "data": payload}, ensure_ascii=False))
    else:
        SKIN.error(message)
        if payload is not None:
            click.echo(json.dumps(payload, indent=2, ensure_ascii=False))
    sys.exit(code)


def _api_call(ctx: click.Context, fn, action: str):
    s = _session(ctx)
    try:
        result = fn()
        s.record(action, {"ok": True})
        _save(ctx)
        emit(ctx, result)
    except APIError as e:
        s.record(action, {"ok": False, "status": e.status, "error": str(e)})
        _save(ctx)
        fail(ctx, str(e), payload=e.payload)


@click.group(invoke_without_command=True)
@click.option("--json", "json_out", is_flag=True, help="Emit machine-readable JSON output")
@click.option("--base-url", envvar="UGCOS_BASE_URL", default=None, help="UGC OS API base URL")
@click.option("--token", envvar="UGCOS_TOKEN", default=None, help="Bearer token")
@click.option("--workspace-id", envvar="UGCOS_WORKSPACE_ID", default=None, help="Workspace ID header")
@click.option("--session-file", envvar="UGCOS_SESSION_FILE", default=None, help="Session JSON path")
@click.pass_context
def cli(ctx: click.Context, json_out: bool, base_url: Optional[str], token: Optional[str],
        workspace_id: Optional[str], session_file: Optional[str]):
    """UGC OS CLI harness - operate UGC OS via its real API and local control tools."""
    store = SessionStore(session_file)
    session = store.load()
    if base_url:
        session.base_url = base_url.rstrip("/")
    if token:
        session.token = token
    if workspace_id:
        session.workspace_id = workspace_id
    ctx.obj = {"json": json_out, "store": store, "session": session}
    if ctx.invoked_subcommand is None:
        ctx.invoke(repl)


# ---- session ----
@cli.group()
def session():
    """Session state (base URL, token, workspace)."""


@session.command("show")
@click.pass_context
def session_show(ctx: click.Context):
    s = _session(ctx)
    data = s.to_dict()
    # mask token
    tok = data.get("token")
    if tok:
        data["token"] = tok[:6] + "..." + tok[-4:] if len(tok) > 12 else "***"
    data["session_file"] = str(_store(ctx).path)
    emit(ctx, data)


@session.command("set")
@click.option("--base-url", default=None)
@click.option("--token", default=None)
@click.option("--workspace-id", default=None)
@click.option("--email", default=None)
@click.pass_context
def session_set(ctx: click.Context, base_url, token, workspace_id, email):
    s = _session(ctx)
    if base_url: s.base_url = base_url.rstrip("/")
    if token: s.token = token
    if workspace_id: s.workspace_id = workspace_id
    if email: s.email = email
    _save(ctx)
    emit(ctx, {"saved": str(_store(ctx).path), "base_url": s.base_url, "workspace_id": s.workspace_id, "email": s.email, "has_token": bool(s.token)})


@session.command("clear")
@click.pass_context
def session_clear(ctx: click.Context):
    _store(ctx).clear()
    emit(ctx, {"cleared": True, "session_file": str(_store(ctx).path)})


# ---- health/status ----
@cli.command("health")
@click.pass_context
def health_cmd(ctx: click.Context):
    """GET /health from the real UGC OS server."""
    _api_call(ctx, lambda: _client(ctx).health(), "health")


@cli.command("ready")
@click.pass_context
def ready_cmd(ctx: click.Context):
    """GET /ready from the real UGC OS server."""
    _api_call(ctx, lambda: _client(ctx).ready(), "ready")


@cli.command("status")
@click.pass_context
def status_cmd(ctx: click.Context):
    """Show local session + server health/status."""
    s = _session(ctx)
    result: dict[str, Any] = {
        "session": {"base_url": s.base_url, "workspace_id": s.workspace_id, "email": s.email, "has_token": bool(s.token)},
        "session_file": str(_store(ctx).path),
    }
    try:
        result["health"] = _client(ctx).health()
    except Exception as e:
        result["health"] = {"error": str(e)}
    try:
        result["system_status"] = _client(ctx).system_status()
    except Exception as e:
        result["system_status"] = {"error": str(e)}
    s.record("status")
    _save(ctx)
    emit(ctx, result)


# ---- auth ----
@cli.group()
def auth():
    """Auth commands against the real UGC OS API."""


@auth.command("login")
@click.option("--email", required=True)
@click.option("--password", required=True, prompt=True, hide_input=True)
@click.pass_context
def auth_login(ctx: click.Context, email: str, password: str):
    c = _client(ctx)
    try:
        res = c.login(email, password)
        s = _session(ctx)
        # common token shapes
        token = None
        ws = s.workspace_id
        if isinstance(res, dict):
            token = res.get("token") or res.get("accessToken") or res.get("jwt")
            user = res.get("user") or {}
            if isinstance(user, dict):
                s.email = user.get("email") or email
                # workspace may be nested
            ws = res.get("workspaceId") or ws
            # sometimes workspaces array
            wss = res.get("workspaces") or (user.get("workspaces") if isinstance(user, dict) else None)
            if not ws and isinstance(wss, list) and wss:
                first = wss[0]
                if isinstance(first, dict):
                    ws = first.get("id") or first.get("workspaceId")
        if token:
            s.token = token
        if ws:
            s.workspace_id = str(ws)
        s.record("auth.login", {"email": email, "ok": True})
        _save(ctx)
        emit(ctx, {"login": "ok", "email": s.email, "workspace_id": s.workspace_id, "has_token": bool(s.token), "raw": res})
    except APIError as e:
        fail(ctx, str(e), payload=e.payload)


@auth.command("me")
@click.pass_context
def auth_me(ctx: click.Context):
    _api_call(ctx, lambda: _client(ctx).me(), "auth.me")


@auth.command("logout")
@click.pass_context
def auth_logout(ctx: click.Context):
    _api_call(ctx, lambda: _client(ctx).logout(), "auth.logout")


# ---- generic resources ----
@cli.group("get")
def get_group():
    """GET common UGC OS resources."""


def _resource_cmd(name, fn_name, path_label):
    @get_group.command(name)
    @click.pass_context
    def cmd(ctx: click.Context):
        _api_call(ctx, lambda: getattr(_client(ctx), fn_name)(), f"get.{name}")
    cmd.__doc__ = f"GET {path_label}"


_resource_cmd("workspaces", "list_workspaces", "/api/workspaces")
_resource_cmd("jobs", "list_jobs", "/api/jobs")
_resource_cmd("workflows", "list_workflows", "/api/workflows")
_resource_cmd("approvals", "list_approvals", "/api/approvals")
_resource_cmd("integrations", "list_integrations", "/api/integrations")
_resource_cmd("niches", "list_niches", "/api/niches")
_resource_cmd("products", "list_products", "/api/products")
_resource_cmd("ideas", "list_ideas", "/api/ideas")
_resource_cmd("tasks", "list_tasks", "/api/tasks")
_resource_cmd("assets", "list_assets", "/api/assets")
_resource_cmd("campaigns", "list_campaigns", "/api/campaigns")
_resource_cmd("analytics-summary", "analytics_summary", "/api/analytics/summary")
_resource_cmd("system-status", "system_status", "/api/system/status")
_resource_cmd("control-status", "control_status", "/api/control/status")


@cli.command("api")
@click.argument("method", type=click.Choice(["GET","POST","PUT","PATCH","DELETE"], case_sensitive=False))
@click.argument("path")
@click.option("--data", "data_json", default=None, help="JSON body string")
@click.option("--param", "params", multiple=True, help="Query param key=value")
@click.pass_context
def api_cmd(ctx: click.Context, method: str, path: str, data_json: Optional[str], params: tuple[str, ...]):
    """Call any UGC OS API endpoint (real server)."""
    body = json.loads(data_json) if data_json else None
    q = {}
    for p in params:
        if "=" in p:
            k, v = p.split("=", 1)
            q[k] = v
    _api_call(ctx, lambda: _client(ctx).request(method.upper(), path, json_body=body, params=q or None), f"api.{method.upper()} {path}")


# ---- controller (real local tool) ----
@cli.group()
def controller():
    """Run the real master-execution-controller.mjs."""


def _make_controller_cmd(name: str, args: list[str]):
    @controller.command(name)
    @click.option("--repo-root", default=None, help="UGC OS repo root (defaults to auto-detect)")
    @click.pass_context
    def cmd(ctx: click.Context, repo_root: Optional[str]):
        root = find_repo_root(repo_root)
        res = run_controller(args, repo_root=root)
        emit(ctx, res, ok=(res.get("returncode") == 0))
        if res.get("returncode", 0) != 0:
            sys.exit(res["returncode"])
    cmd.__name__ = f"controller_{name}"
    return cmd


_make_controller_cmd("status", ["status"])
_make_controller_cmd("validate", ["validate"])
_make_controller_cmd("plan", ["plan"])
_make_controller_cmd("next", ["next"])
_make_controller_cmd("doctor", ["doctor"])
_make_controller_cmd("release", ["release"])


@controller.command("explain")
@click.argument("task_id")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_explain(ctx: click.Context, task_id: str, repo_root: Optional[str]):
    """Explain a specific controller task (real controller)."""
    root = find_repo_root(repo_root)
    res = run_controller(["explain", task_id], repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("claim")
@click.argument("task_id")
@click.option("--actor", default=None, help="Claim actor/agent id")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_claim(ctx: click.Context, task_id: str, actor: Optional[str], repo_root: Optional[str]):
    """Claim a task via the real controller (mutates state)."""
    root = find_repo_root(repo_root)
    args = ["claim", task_id]
    if actor:
        args += ["--actor", actor]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("checkpoint")
@click.argument("task_id")
@click.option("--note", default=None, help="Checkpoint note")
@click.option("--evidence", default=None, help="Evidence path")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_checkpoint(ctx: click.Context, task_id: str, note: Optional[str], evidence: Optional[str], repo_root: Optional[str]):
    """Write a checkpoint for a task (mutates state)."""
    root = find_repo_root(repo_root)
    args = ["checkpoint", task_id]
    if note:
        args += ["--note", note]
    if evidence:
        args += ["--evidence", evidence]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("complete")
@click.argument("task_id")
@click.option("--evidence", default=None, help="Evidence path")
@click.option("--note", default=None, help="Completion note")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_complete(ctx: click.Context, task_id: str, evidence: Optional[str], note: Optional[str], repo_root: Optional[str]):
    """Mark a task complete via controller (mutates state; respects gates)."""
    root = find_repo_root(repo_root)
    args = ["complete", task_id]
    if evidence:
        args += ["--evidence", evidence]
    if note:
        args += ["--note", note]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("fail")
@click.argument("task_id")
@click.option("--reason", default=None, help="Failure reason")
@click.option("--evidence", default=None, help="Evidence path")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_fail(ctx: click.Context, task_id: str, reason: Optional[str], evidence: Optional[str], repo_root: Optional[str]):
    """Mark a task failed via controller (mutates state)."""
    root = find_repo_root(repo_root)
    args = ["fail", task_id]
    if reason:
        args += ["--reason", reason]
    if evidence:
        args += ["--evidence", evidence]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("block")
@click.argument("task_id")
@click.option("--reason", default=None, help="Blocker reason")
@click.option("--evidence", default=None, help="Evidence path")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_block(ctx: click.Context, task_id: str, reason: Optional[str], evidence: Optional[str], repo_root: Optional[str]):
    """Mark a task blocked via controller (mutates state)."""
    root = find_repo_root(repo_root)
    args = ["block", task_id]
    if reason:
        args += ["--reason", reason]
    if evidence:
        args += ["--evidence", evidence]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("recover")
@click.argument("task_id")
@click.option("--note", default=None, help="Recovery note")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_recover(ctx: click.Context, task_id: str, note: Optional[str], repo_root: Optional[str]):
    """Recover a task via controller (mutates state)."""
    root = find_repo_root(repo_root)
    args = ["recover", task_id]
    if note:
        args += ["--note", note]
    res = run_controller(args, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("run")
@click.argument("args", nargs=-1)
@click.option("--repo-root", default=None)
@click.pass_context
def controller_run(ctx: click.Context, args: tuple[str, ...], repo_root: Optional[str]):
    """Run an arbitrary controller subcommand (use with care)."""
    if not args:
        fail(ctx, "Provide controller args, e.g. controller run status")
    root = find_repo_root(repo_root)
    res = run_controller(list(args), repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


@controller.command("state")
@click.option("--repo-root", default=None)
@click.option("--summary/--full", default=True, help="Show summarized state (default) or full JSON")
@click.pass_context
def controller_state(ctx: click.Context, repo_root: Optional[str], summary: bool):
    """Read local UGC_OS_MASTER_EXECUTION_STATE.json (read-only)."""
    root = find_repo_root(repo_root)
    try:
        state = read_master_state(root)
        payload = {
            "path": str(master_state_path(root)),
            "summary": summarize_master_state(state),
        }
        if not summary:
            payload["state"] = state
        emit(ctx, payload)
    except Exception as e:
        fail(ctx, str(e))


@controller.command("blockers")
@click.option("--repo-root", default=None)
@click.pass_context
def controller_blockers(ctx: click.Context, repo_root: Optional[str]):
    """Show blocked tasks from local master execution state (read-only)."""
    root = find_repo_root(repo_root)
    try:
        state = read_master_state(root)
        summary = summarize_master_state(state)
        emit(ctx, {
            "path": str(master_state_path(root)),
            "blockedCount": summary["blocked"],
            "blockedTasks": summary["blockedTasks"],
        })
    except Exception as e:
        fail(ctx, str(e))


# ---- repo ----
@cli.group()
def repo():
    """Local repo utilities."""


@repo.command("info")
@click.option("--repo-root", default=None)
@click.pass_context
def repo_info(ctx: click.Context, repo_root: Optional[str]):
    root = find_repo_root(repo_root)
    pkg = {}
    pj = root / "package.json"
    if pj.exists():
        try:
            pkg = json.loads(pj.read_text(encoding="utf-8"))
        except Exception:
            pkg = {}
    emit(ctx, {
        "repo_root": str(root),
        "name": pkg.get("name"),
        "version": pkg.get("version"),
        "scripts": sorted((pkg.get("scripts") or {}).keys()),
        "has_controller": (root / "scripts" / "master-execution-controller.mjs").exists(),
    })


@repo.command("run-script")
@click.argument("script")
@click.option("--repo-root", default=None)
@click.pass_context
def repo_run_script(ctx: click.Context, script: str, repo_root: Optional[str]):
    """Run a package.json script via npm run (real tool)."""
    root = find_repo_root(repo_root)
    res = run_npm_script(script, repo_root=root)
    emit(ctx, res, ok=(res.get("returncode") == 0))
    if res.get("returncode", 0) != 0:
        sys.exit(res.get("returncode", 1))


# ---- quality gates (local, real tools) ----
@cli.group()
def quality():
    """Run local quality gates using real Node/tool entrypoints (Termux-safe)."""


@quality.command("list")
@click.pass_context
def quality_list(ctx: click.Context):
    """List supported quality gates."""
    emit(ctx, {"gates": list_quality_gates()})


@quality.command("run")
@click.argument("name")
@click.option("--repo-root", default=None)
@click.option("--timeout", default=600.0, type=float, show_default=True)
@click.pass_context
def quality_run(ctx: click.Context, name: str, repo_root: Optional[str], timeout: float):
    """Run a named quality gate (typecheck/lint/build/test/controller-validate/controller-selftest)."""
    root = find_repo_root(repo_root)
    try:
        res = run_quality_gate(name, repo_root=root, timeout=timeout)
        emit(ctx, res, ok=bool(res.get("ok")))
        if res.get("returncode", 0) != 0:
            sys.exit(res.get("returncode", 1))
    except Exception as e:
        fail(ctx, str(e))


# ---- REPL ----
@cli.command("repl")
@click.pass_context
def repl(ctx: click.Context):
    """Interactive REPL for UGC OS."""
    SKIN.print_banner()
    pt_session = SKIN.create_prompt_session()
    s = _session(ctx)
    commands = {
        "status": "Show session + server status",
        "health": "Check /health",
        "ready": "Check /ready",
        "session show|set|clear": "Manage session state",
        "auth login|me|logout": "Authenticate against real API",
        "get <resource>": "Fetch workspaces/jobs/workflows/...",
        "api <METHOD> <PATH>": "Raw API call",
        "controller status|next|plan|validate|doctor|explain|claim|...": "Run master controller",
        "controller state|blockers": "Read local master state (read-only)",
        "quality list|run <gate>": "Run local quality gates (Termux-safe)",
        "repo info": "Show repo info",
        "help": "Show help",
        "exit": "Exit REPL",
    }
    while True:
        try:
            line = SKIN.get_input(pt_session, project_name=(s.workspace_id or "no-workspace"), modified=False)
        except (EOFError, KeyboardInterrupt):
            SKIN.print_goodbye()
            break
        if not line:
            continue
        line = line.strip()
        if line in {"exit", "quit", "q"}:
            SKIN.print_goodbye()
            break
        if line in {"help", "?"}:
            SKIN.help(commands)
            continue
        # dispatch via click parsing
        try:
            args = line.split()
            # run in a fresh context but preserve session object
            cli.main(args=args, standalone_mode=False, obj=ctx.obj)
        except SystemExit as e:
            # click may raise; ignore nonzero in REPL but show
            if getattr(e, "code", 0) not in (0, None):
                SKIN.warning(f"command exited with code {e.code}")
        except Exception as e:
            SKIN.error(str(e))


def main():
    cli()


if __name__ == "__main__":
    main()
