"""Stateful session for the UGC OS CLI harness."""
from __future__ import annotations

import json
import os
from copy import deepcopy
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Any, Optional


def _default_session_path() -> Path:
    base = os.environ.get("UGCOS_CLI_HOME") or os.path.join(os.path.expanduser("~"), ".ugcos-cli")
    return Path(base) / "session.json"


def _locked_save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


@dataclass
class Session:
    base_url: str = "http://127.0.0.1:3000"
    token: Optional[str] = None
    workspace_id: Optional[str] = None
    email: Optional[str] = None
    last_request: Optional[dict] = None
    history: list = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict) -> "Session":
        known = {k: v for k, v in (data or {}).items() if k in cls.__dataclass_fields__}
        return cls(**known)

    def record(self, action: str, meta: Optional[dict] = None) -> None:
        entry = {"action": action, "meta": meta or {}}
        self.history.append(entry)
        # keep bounded
        if len(self.history) > 200:
            self.history = self.history[-200:]
        self.last_request = entry


class SessionStore:
    def __init__(self, path: Optional[str | Path] = None):
        self.path = Path(path) if path else _default_session_path()

    def load(self) -> Session:
        if not self.path.exists():
            return Session()
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            return Session.from_dict(data)
        except Exception:
            return Session()

    def save(self, session: Session) -> Path:
        _locked_save_json(self.path, session.to_dict())
        return self.path

    def clear(self) -> None:
        if self.path.exists():
            self.path.unlink()

    def exists(self) -> bool:
        return self.path.exists()
