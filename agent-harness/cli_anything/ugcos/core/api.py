"""HTTP client for the real UGC OS Fastify API."""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Optional


class APIError(RuntimeError):
    def __init__(self, status: int, message: str, payload: Any = None):
        super().__init__(f"HTTP {status}: {message}")
        self.status = status
        self.payload = payload


class UgcOsClient:
    def __init__(self, base_url: str = "http://127.0.0.1:3000", token: Optional[str] = None,
                 workspace_id: Optional[str] = None, timeout: float = 30.0):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.workspace_id = workspace_id
        self.timeout = timeout

    def _headers(self, extra: Optional[dict] = None) -> dict:
        headers = {"Accept": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        if self.workspace_id:
            headers["X-Workspace-Id"] = str(self.workspace_id)
        if extra:
            headers.update(extra)
        return headers

    def request(self, method: str, path: str, *, json_body: Any = None, data: Any = None,
                headers: Optional[dict] = None, params: Optional[dict] = None) -> Any:
        url = self.base_url + (path if path.startswith("/") else "/" + path)
        if params:
            clean = {k: v for k, v in params.items() if v is not None}
            if clean:
                url += ("&" if "?" in url else "?") + urllib.parse.urlencode(clean)
        body = None
        req_headers = self._headers(headers)
        if json_body is not None:
            body = json.dumps(json_body).encode("utf-8")
            req_headers["Content-Type"] = "application/json"
        elif data is not None:
            body = data if isinstance(data, (bytes, bytearray)) else str(data).encode("utf-8")
        req = urllib.request.Request(url, data=body, headers=req_headers, method=method.upper())
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                raw = resp.read()
                ct = resp.headers.get("content-type", "")
                if "application/json" in ct:
                    return json.loads(raw.decode("utf-8")) if raw else None
                try:
                    return json.loads(raw.decode("utf-8")) if raw else None
                except Exception:
                    return {"status": resp.status, "text": raw.decode("utf-8", errors="replace")}
        except urllib.error.HTTPError as e:
            raw = e.read()
            payload = None
            try:
                payload = json.loads(raw.decode("utf-8")) if raw else None
            except Exception:
                payload = {"text": raw.decode("utf-8", errors="replace")}
            msg = ""
            if isinstance(payload, dict):
                msg = payload.get("error") or payload.get("message") or str(payload)
            else:
                msg = str(payload)
            raise APIError(e.code, msg, payload) from None

    def get(self, path: str, **kw): return self.request("GET", path, **kw)
    def post(self, path: str, **kw): return self.request("POST", path, **kw)
    def put(self, path: str, **kw): return self.request("PUT", path, **kw)
    def patch(self, path: str, **kw): return self.request("PATCH", path, **kw)
    def delete(self, path: str, **kw): return self.request("DELETE", path, **kw)

    # Convenience methods mapping to real UGC OS API
    def health(self): return self.get("/health")
    def ready(self): return self.get("/ready")
    def signup(self, email: str, password: str, workspace_name: str = "My Workspace"):
        return self.post("/api/auth/signup", json_body={"email": email, "password": password, "workspaceName": workspace_name})
    def login(self, email: str, password: str):
        return self.post("/api/auth/login", json_body={"email": email, "password": password})
    def me(self): return self.get("/api/auth/me")
    def logout(self): return self.post("/api/auth/logout")
    def list_workspaces(self): return self.get("/api/workspaces")
    def system_status(self): return self.get("/api/system/status")
    def control_status(self): return self.get("/api/control/status")
    def list_jobs(self): return self.get("/api/jobs")
    def get_job(self, job_id: str): return self.get(f"/api/jobs/{job_id}")
    def list_workflows(self): return self.get("/api/workflows")
    def run_workflow(self, workflow_id: str, body: Optional[dict] = None):
        return self.post(f"/api/workflows/{workflow_id}/run", json_body=body or {})
    def list_approvals(self): return self.get("/api/approvals")
    def list_integrations(self): return self.get("/api/integrations")
    def list_niches(self): return self.get("/api/niches")
    def list_products(self): return self.get("/api/products")
    def list_ideas(self): return self.get("/api/ideas")
    def list_tasks(self): return self.get("/api/tasks")
    def list_assets(self): return self.get("/api/assets")
    def list_campaigns(self): return self.get("/api/campaigns")
    def analytics_summary(self): return self.get("/api/analytics/summary")
