import json
import os
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

click = pytest.importorskip("click")


def _resolve_cli(name: str):
    """Resolve installed CLI command; falls back to python -m for dev.

    Set env CLI_ANYTHING_FORCE_INSTALLED=1 to require the installed command.
    """
    import shutil

    force = os.environ.get("CLI_ANYTHING_FORCE_INSTALLED", "").strip() == "1"
    path = shutil.which(name)
    if path:
        print(f"[_resolve_cli] Using installed command: {path}")
        return [path]
    if force:
        raise RuntimeError(f"{name} not found in PATH. Install with: pip install -e .")
    # module fallback for this package
    module = "cli_anything.ugcos.ugcos_cli"
    print(f"[_resolve_cli] Falling back to: {sys.executable} -m {module}")
    return [sys.executable, "-m", module]


class _Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        if self.path == "/health":
            body = b'{"status":"ok"}'
        elif self.path == "/ready":
            body = b'{"status":"ready","db":"ok"}'
        elif self.path == "/api/jobs":
            body = b'{"jobs":[{"id":"j1","status":"queued"}]}'
        else:
            body = b'{"error":"not found"}'
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        return


@pytest.fixture()
def http_server():
    server = HTTPServer(("127.0.0.1", 0), _Handler)
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()


class TestCLI:
    CLI_BASE = _resolve_cli("cli-anything-ugcos")

    def _run(self, args, check=False, env=None):
        e = os.environ.copy()
        if env:
            e.update(env)
        return subprocess.run(self.CLI_BASE + args, capture_output=True, text=True, check=check, env=e)

    def test_help(self):
        r = self._run(["--help"])
        assert r.returncode == 0
        assert "UGC OS CLI harness" in r.stdout
        assert "session" in r.stdout
        assert "controller" in r.stdout

    def test_session_show_json(self, tmp_path: Path):
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "session", "show"])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        assert data["data"]["session_file"] == str(session_file)
        print(f"\n  session file: {session_file}")

    def test_session_set_and_show(self, tmp_path: Path):
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "session", "set", "--base-url", "http://example.test", "--workspace-id", "ws1", "--token", "secret-token-123456"])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["data"]["workspace_id"] == "ws1"
        assert data["data"]["has_token"] is True
        # show masks token
        r2 = self._run(["--json", "--session-file", str(session_file), "session", "show"])
        d2 = json.loads(r2.stdout)
        assert d2["data"]["token"] != "secret-token-123456"
        assert "..." in d2["data"]["token"]
        print(f"\n  session persisted: {session_file} ({session_file.stat().st_size} bytes)")

    def test_health_against_stub(self, http_server, tmp_path: Path):
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "--base-url", http_server, "health"])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        assert data["data"]["status"] == "ok"

    def test_api_get_jobs_against_stub(self, http_server, tmp_path: Path):
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "--base-url", http_server, "api", "GET", "/api/jobs"])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        assert data["data"]["jobs"][0]["id"] == "j1"

    def test_repo_info_real_repo(self, tmp_path: Path):
        # use actual repo
        repo = "/home/kaishinglo/ugc-affiliate-creator-clipping-os"
        if not Path(repo).exists():
            pytest.skip("UGC OS repo not present")
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "repo", "info", "--repo-root", repo])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        assert data["data"]["name"] == "ugc-affiliate-creator-clipping-os"
        assert data["data"]["has_controller"] is True
        print(f"\n  repo detected: {data['data']['repo_root']}")

    def test_controller_status_real_repo(self, tmp_path: Path):
        repo = "/home/kaishinglo/ugc-affiliate-creator-clipping-os"
        if not Path(repo).exists():
            pytest.skip("UGC OS repo not present")
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "controller", "status", "--repo-root", repo])
        # status may return 0; either way should give structured JSON
        assert r.stdout.strip()
        data = json.loads(r.stdout)
        assert "data" in data
        # structured result should include command/returncode
        assert "returncode" in data["data"]
        print(f"\n  controller status returncode={data['data']['returncode']}")

    def test_workflow_session_persists_state(self, http_server, tmp_path: Path):
        """Realistic workflow: set session -> health -> api get jobs -> session show."""
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "session", "set", "--base-url", http_server, "--workspace-id", "ws-demo"])
        assert r.returncode == 0
        r = self._run(["--json", "--session-file", str(session_file), "health"])
        assert json.loads(r.stdout)["data"]["status"] == "ok"
        r = self._run(["--json", "--session-file", str(session_file), "api", "GET", "/api/jobs"])
        jobs = json.loads(r.stdout)["data"]["jobs"]
        assert len(jobs) == 1
        r = self._run(["--json", "--session-file", str(session_file), "session", "show"])
        shown = json.loads(r.stdout)["data"]
        assert shown["workspace_id"] == "ws-demo"
        assert len(shown["history"]) >= 2
        print(f"\n  workflow session: {session_file} history={len(shown['history'])}")


    def test_help_shows_new_groups(self):
        r = self._run(["--help"])
        assert r.returncode == 0
        assert "quality" in r.stdout
        assert "controller" in r.stdout

    def test_quality_list_json(self, tmp_path: Path):
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "quality", "list"])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        names = [g["name"] for g in data["data"]["gates"]]
        assert "typecheck" in names
        assert "lint" in names
        assert "test" in names
        assert "controller-validate" in names

    def test_controller_state_summary_real_repo(self, tmp_path: Path):
        repo = "/home/kaishinglo/ugc-affiliate-creator-clipping-os"
        if not Path(repo).exists():
            pytest.skip("UGC OS repo not present")
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "controller", "state", "--repo-root", repo])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        summary = data["data"]["summary"]
        assert "taskCount" in summary
        assert summary["taskCount"] >= 1
        assert "blocked" in summary
        print(f"\n  master state tasks={summary['taskCount']} blocked={summary['blocked']}")

    def test_controller_blockers_real_repo(self, tmp_path: Path):
        repo = "/home/kaishinglo/ugc-affiliate-creator-clipping-os"
        if not Path(repo).exists():
            pytest.skip("UGC OS repo not present")
        session_file = tmp_path / "session.json"
        r = self._run(["--json", "--session-file", str(session_file), "controller", "blockers", "--repo-root", repo])
        assert r.returncode == 0
        data = json.loads(r.stdout)
        assert data["ok"] is True
        assert "blockedCount" in data["data"]
        assert isinstance(data["data"]["blockedTasks"], list)

    def test_controller_explain_real_repo(self, tmp_path: Path):
        repo = "/home/kaishinglo/ugc-affiliate-creator-clipping-os"
        if not Path(repo).exists():
            pytest.skip("UGC OS repo not present")
        session_file = tmp_path / "session.json"
        # use a task id that exists in state; A-001 is commonly present
        r = self._run(["--json", "--session-file", str(session_file), "controller", "explain", "A-001", "--repo-root", repo])
        # explain should return structured output; returncode may be 0
        data = json.loads(r.stdout)
        assert "data" in data
        assert data["data"]["returncode"] in (0, 1, 2)
        # if success, stdout/json should mention A-001
        out = (data["data"].get("stdout") or "") + json.dumps(data["data"].get("json") or {})
        assert "A-001" in out or data["data"].get("returncode") != 0
