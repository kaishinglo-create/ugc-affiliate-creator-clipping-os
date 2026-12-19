# Workforce Model Policy (UGC OS)

Verifiziert am 2026-12-10 via `tools.opencode.models({ provider: "opencode", type: "chat" })`.

## Freigegebene FREE-Modelle (Provider `opencode`)

Nur Modelle mit `status: active` und explizit kostenlosem Namen werden für Subagents verwendet:

| Model ID | Status | Verwendung (Beispiel) |
| --- | --- | --- |
| `opencode/hy4-flash-free` | active | Primary Orchestrator, Master Execution |
| `opencode/deepseek-v4.1-flash-free` | active | Controller, Debugging, Repair |
| `opencode/muse-ember-1.1-free` | active | Architektur, Security/Independent Review |
| `opencode/flint-v1.1-free` | active | Verifier, Frontend, Media |
| `opencode/iceman-free` | active | API-Audit, Stop-Safety |
| `opencode/seaglass-alpha-free` | active | Independent Review |
| `opencode/tidepool-alpha-free` | active | Repo-Hygiene |
| `opencode/mimo-v2.6-flash-free` | active | Synthese, KDP |
| `opencode/nemotron-3.5-lightning-free` | active | Regression, Self-Learning |
| `opencode/tinsel-alpha-free` | active | Mobile, QA (reserve) |
| `opencode/nemotron-3.5-super-vl-free` | active | Reserve (Vision) |

Nicht verwendet: `opencode/subq-savant-1.4-free` (beta), `opencode/big-pickle` (Kostenstatus nicht explizit free), `opencode/beam-free` (nicht verfügbar — Ursache des Subagent-Fehlers).

## Regeln
- Jeder Agent darf ein anderes freies Modell wählen; Änderungen nur innerhalb dieser Liste.
- Kein Paid- oder unbekanntes Modell, kein automatischer Fallback auf Paid.
- Kostenstatus vor Use verifizieren; bei Unklarheit blocken.
- Neue Free-Modelle nur nach Verifikation via `tools.opencode.models` aufnehmen.
