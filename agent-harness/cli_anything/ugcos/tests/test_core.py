import json
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from cli_anything.ugcos.core.api import APIError, UgcOsClient
from cli_anything.ugcos.core.session import Session, SessionStore
from cli_anything.ugcos.utils.ugcos_backend import find_repo_root, summarize_master_state, run_quality_gate, read_master_state


class _Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        if self.path.startswith("/health"):
            body = b'{"status":"ok"}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.startswith("/api/items"):
            body = json.dumps({"items": [1, 2], "q": self.path}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        body = b'{"error":"not found"}'
        self.send_response(404)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):  # noqa: N802
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        payload = json.loads(raw.decode()) if raw else None
        body = json.dumps({"received": payload, "path": self.path}).encode()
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


def test_session_defaults_round_trip():
    s = Session()
    d = s.to_dict()
    assert d["base_url"].startswith("http://")
    s2 = Session.from_dict(d)
    assert s2.base_url == s.base_url
    assert s2.history == []


def test_session_store_save_load_clear(tmp_path: Path):
    store = SessionStore(tmp_path / "s.json")
    assert not store.exists()
    s = Session(base_url="http://example.com", token="tok123", workspace_id="ws1", email="a@b.com")
    s.record("health", {"ok": True})
    store.save(s)
    assert store.exists()
    loaded = store.load()
    assert loaded.base_url == "http://example.com"
    assert loaded.token == "tok123"
    assert loaded.workspace_id == "ws1"
    assert loaded.email == "a@b.com"
    assert loaded.history[-1]["action"] == "health"
    store.clear()
    assert not store.exists()


def test_session_history_bounded(tmp_path: Path):
    s = Session()
    for i in range(250):
        s.record("x", {"i": i})
    assert len(s.history) == 200
    assert s.history[0]["meta"]["i"] == 50


def test_client_headers(http_server):
    c = UgcOsClient(base_url=http_server, token="abc", workspace_id="ws-9")
    h = c._headers()
    assert h["Authorization"] == "Bearer abc"
    assert h["X-Workspace-Id"] == "ws-9"


def test_client_get_json(http_server):
    c = UgcOsClient(base_url=http_server)
    res = c.get("/health")
    assert res["status"] == "ok"


def test_client_get_query_params(http_server):
    c = UgcOsClient(base_url=http_server)
    res = c.get("/api/items", params={"a": "1", "b": None})
    assert "a=1" in res["q"]
    assert "b=" not in res["q"]


def test_client_post_json(http_server):
    c = UgcOsClient(base_url=http_server)
    res = c.post("/api/things", json_body={"name": "x"})
    assert res["received"] == {"name": "x"}
    assert res["path"] == "/api/things"


def test_client_http_error(http_server):
    c = UgcOsClient(base_url=http_server)
    with pytest.raises(APIError) as ei:
        c.get("/missing")
    assert ei.value.status == 404
    assert isinstance(ei.value.payload, dict)


def test_find_repo_root_from_nested(tmp_path: Path):
    root = tmp_path / "repo"
    (root / "src").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    nested = root / "a" / "b"
    nested.mkdir(parents=True)
    found = find_repo_root(str(nested))
    assert found == root.resolve()


def test_find_repo_root_env_override(tmp_path: Path, monkeypatch):
    root = tmp_path / "repo2"
    (root / "src").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    monkeypatch.setenv("UGCOS_REPO_ROOT", str(root))
    found = find_repo_root(str(tmp_path))
    assert found == root.resolve()


def test_run_controller_missing_script_returns_structured_error(tmp_path: Path):
    # repo root exists but no controller script
    root = tmp_path / "repo3"
    (root / "src").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    from cli_anything.ugcos.utils.ugcos_backend import run_controller

    with pytest.raises(RuntimeError) as ei:
        run_controller(["status"], repo_root=root)
    assert "Master controller not found" in str(ei.value)


def test_summarize_master_state_counts():
    state = {
        "tasks": [
            {"id": "A-001", "status": "VERIFIED_PASS", "priority": "P0", "phase": "A"},
            {"id": "A-002", "status": "NOT_STARTED", "priority": "P0", "phase": "A"},
            {"id": "A-003", "status": "IMPLEMENTED_UNVERIFIED", "priority": "P1", "phase": "A"},
            {"id": "A-004", "status": "BLOCKED", "priority": "P1", "phase": "A"},
            {"id": "A-005", "status": "IN_PROGRESS", "priority": "P1", "phase": "A"},
            {"id": "A-006", "status": "OWNER_APPROVAL_REQUIRED", "priority": "P1", "phase": "A"},
        ]
    }
    s = summarize_master_state(state)
    assert s["taskCount"] == 6
    assert s["verifiedPass"] == 1
    assert s["notStarted"] == 1
    assert s["implementedUnverified"] == 1
    assert s["blocked"] == 1
    assert s["inProgress"] == 1
    assert s["ownerApprovalRequired"] == 1
    assert s["blockedTasks"][0]["id"] == "A-004"


def test_read_master_state_missing(tmp_path: Path):
    root = tmp_path / "repo"
    (root / "src").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    with pytest.raises(RuntimeError) as ei:
        read_master_state(root)
    assert "Master execution state not found" in str(ei.value)


def test_run_quality_gate_unknown(tmp_path: Path):
    root = tmp_path / "repo"
    (root / "src").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    with pytest.raises(RuntimeError) as ei:
        run_quality_gate("nope", repo_root=root)
    assert "Unknown quality gate" in str(ei.value)


def test_run_quality_gate_builds_node_command(monkeypatch, tmp_path: Path):
    root = tmp_path / "repo"
    (root / "src").mkdir(parents=True)
    (root / "scripts").mkdir(parents=True)
    (root / "package.json").write_text("{}", encoding="utf-8")
    (root / "src" / "index.ts").write_text("export {}", encoding="utf-8")
    # create fake tsc entrypoint
    tsc = root / "node_modules" / "typescript" / "bin"
    tsc.mkdir(parents=True)
    (tsc / "tsc").write_text("// fake", encoding="utf-8")

    calls = {}

    class R:
        returncode = 0
        stdout = "ok"
        stderr = ""

    def fake_run(cmd, cwd=None, capture_output=None, text=None, timeout=None):
        calls["cmd"] = cmd
        calls["cwd"] = cwd
        return R()

    monkeypatch.setattr("cli_anything.ugcos.utils.ugcos_backend.subprocess.run", fake_run)
    monkeypatch.setattr("cli_anything.ugcos.utils.ugcos_backend.find_node", lambda: "/usr/bin/node")
    res = run_quality_gate("typecheck", repo_root=root)
    assert res["ok"] is True
    assert calls["cmd"][0] == "/usr/bin/node"
    assert calls["cmd"][1].endswith("node_modules/typescript/bin/tsc")
    assert "--noEmit" in calls["cmd"]
