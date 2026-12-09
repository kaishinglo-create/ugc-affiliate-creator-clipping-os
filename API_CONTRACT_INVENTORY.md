# API-Verträge (Teilbestand)

Quelle: `src/index.ts`, `src/ai/gateway.ts`, `src/engine.ts`. Vollständiges Inventar aller Fastify-Routen und Schemas steht aus.

| Methode / Route | Antwort | Autorisierung |
|---|---|---|
| GET `/api/security/kill-switch` | `{active: boolean}` | `requireAuthWorkspace` |
| POST `/api/security/kill-switch/activate` | `{active: true}`; optional `reason` | OWNER/ADMIN |
| POST `/api/security/kill-switch/deactivate` | `{active: false}` | OWNER |
| GET `/api/security/events` | `{events: SecurityEvent[]}`; maximal 50 | `requireAuthWorkspace` |
| GET `/api/engine/status` | `{engine, queue}` | `requireAuthWorkspace` |
| GET `/api/ai/status` | `provider`, `configured`, `mode`, `budget`, ggf. `error` | bestehender Session-/Workspace-Handler; siehe `src/index.ts` |
| GET `/api/agents/readiness` | Provider-, Modus-, Budget- und Agentenprüfungen | `requireAuthWorkspace` |

Keine Endpunkte erfunden; kein Aufruf für KI-Inferenz durch die Cockpit-Statusabfrage. Staging-Verträge nicht live verifiziert.
