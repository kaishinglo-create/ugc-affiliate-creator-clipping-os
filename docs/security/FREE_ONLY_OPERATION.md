# K.7 — Free-only Betrieb

Der manuelle Textchat verwendet eigene, verschlüsselt gespeicherte API-Keys pro Workspace. Workspace-Admins und -Owner lösen jeden Chat-Aufruf oder Verbindungstest selbst aus. Die Abrechnung erfolgt über das jeweilige Anbieterkonto. Für den autonomen Betrieb gilt weiterhin die Free-only-Policy.


Stand: 2026-11-30 · Branch `main` mit uncommitteten Phase-K-Änderungen ·
Basis `a159c83`.

Ziel: Der lokale Betrieb verwendet ausschließlich kostenlose Modelle und
Dienste, hat keinen bezahlten Fallback und begrenzt KI-Nutzung hart. Wo Quoten
oder Kosten nicht messbar sind, wird das ausdrücklich als unbekannt markiert.

Statuslabels: `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`, `EXTERNAL_LIVE_VERIFIED`,
`EXTERNAL_BLOCKED`, `APPROVAL_PENDING`.

## 1. Provider-Inventar

| Provider | Rolle | Status | Nachweis |
|---|---|---|---|
| Ollama Cloud (`ollama-cloud`) | einziger KI-Provider | `LOCAL_VERIFIED` (Code/Tests), `EXTERNAL_LIVE_VERIFIED` nein | `src/ai/provider.ts`, `tests/k7-free-only.test.ts` |
| OpenCode Free-Modelle | Agent-/Tooling-Modelle, nicht App-Runtime | `LOCAL_VERIFIED` (Allowlist), Live-Lauf nicht Teil dieser Abnahme | `scripts/free-models.json` |
| YouTube/TikTok/Instagram | Publishing/Analytics | `EXTERNAL_BLOCKED` (keine gültigen OAuth-Zugänge) | `docs/completion/EXTERNAL_BLOCKERS.txt` |
| API-Anything | optionale Integration | `EXTERNAL_BLOCKED` (kein Live-Provider) | `docs/completion/EXTERNAL_BLOCKERS.txt` |

Es gibt genau eine `AIProvider`-Implementierung:
`OllamaCloudProvider` in `src/ai/provider.ts`. `defaultProvider()` liefert
ausschließlich diese Instanz. Es existiert kein zweiter Provider, kein
Provider-Router und kein bezahlter Fallback.

## 2. Keine bezahlten SDKs, Endpunkte oder Billing-Routen

Geprüft durch `tests/k7-free-only.test.ts` und
`scripts/security-evidence.mjs`:

- keine Abhängigkeiten `openai`, `@anthropic-ai/sdk`,
  `@google/generative-ai`, `cohere-ai`, `groq-sdk`, `replicate`,
  `mistralai`;
- keine Endpunkte `api.openai.com`, `api.anthropic.com`,
  `generativelanguage.googleapis.com`, `api.mistral.ai`, `api.cohere.ai`,
  `api.groq.com` im Anwendungscode;
- `.env.example` enthält nur `OLLAMA_API_KEY`, keine Paid-Provider-Keys;
- keine Billing-, Abo- oder Zahlungsroute; Audit-Einträge tragen
  `costMetadata: not-supplied-by-provider`, keine erfundenen Kosten.

## 3. Harte Tagesgrenze

`src/ai/gateway.ts` reserviert pro Workspace und UTC-Tag atomar:

- Standardlimit: **100** Anfragen (`AI_MAX_DAILY_REQUESTS_PER_WORKSPACE`,
  Fallback `OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE`).
- `0` oder ein ungültiger Wert deaktiviert KI vollständig
  (`AI_BUDGET_DISABLED`); es wird kein Provider aufgerufen.
- Die Reservierung ist ein Audit-Datensatz und wird mit
  `pg_advisory_xact_lock` serialisiert. Auch fehlgeschlagene oder ungültige
  Provider-Antworten verbrauchen einen Slot.
- Bei Erreichen des Limits wirft der Gateway `AI_BUDGET_EXCEEDED`
  (`retryable: false`). Im `auto`-Modus wird die deterministische Ausgabe
  sichtbar mit `_meta.fallbackReason = "budget_exhausted"` markiert; im
  `required`-Modus schlägt die Aufgabe fehl.

Nachweise: `tests/ai-gateway.test.ts` (Budget, Parallelität, Fehler),
`tests/k7-free-only.test.ts` (Limit-Semantik, Budget-Fallback ohne
Provider-Aufruf).

## 4. Kein stiller Fallback

`src/ai/agent-runtime.ts`:

| Modus | KI konfiguriert? | Verhalten |
|---|---|---|
| `off` | egal | deterministische Ausgabe, `_meta.source = deterministic_planner`, `fallbackReason = mode_off` |
| `auto` | nein | deterministische Ausgabe, `fallbackReason = ai_unconfigured` |
| `auto` | ja, Budget erschöpft | deterministische Ausgabe, `fallbackReason = budget_exhausted` |
| `auto` | ja, Provider-/Validierungsfehler | Fehler wird propagiert, **kein** stiller Fallback |
| `required` | nein | `AIConfigurationError(AI_NOT_CONFIGURED)`, Aufgabe schlägt sichtbar fehl |
| `required` | ja, Fehler | Fehler wird propagiert |

Jede deterministische Ausgabe trägt `_meta` mit `source`, `provider: "none"`,
`model: null`, `usage: null` und `fallbackReason`. Ein Aufrufer kann sie damit
nicht als KI-Ausgabe ausgeben.

## 5. Rate- und Ressourcenlimits

| Limit | Wert | Ort |
|---|---|---|
| Globale API-Rate | 100 Anfragen/Minute | `src/index.ts` (`@fastify/rate-limit`) |
| Login/Signup | 10 Anfragen/Minute | `src/index.ts` |
| Request-Body | Fastify-Default 1 MB | Fastify |
| Medien-Upload | 8 MB Default, hart auf 32 MB begrenzt | `src/media-workspace.ts` |
| Tages-KI | 100/Workspace/UTC-Tag, `0` deaktiviert | `src/ai/gateway.ts` |
| MCP/cgroup-Profil | lokaler Inhalt aus PR #100 | `APPROVAL_PENDING`, nicht gemergt |

Der cgroup-Profile-Inhalt ist lokal vorhanden, aber PR #100 ist **offen** und
nicht genehmigt. Es wird nicht behauptet, dass das Profil produktiv aktiv ist.
Controller und Supervisor bleiben gestoppt; `docs/completion/controller/STOP`
bleibt aktiv.

## 6. Free-Model-Allowlist (Agent-Tooling)

`scripts/free-models.json` enthält 10 Modelle des Anbieters `opencode`, die am
2026-11-24 mit `opencode models` als kostenlos (input/output/cache = 0)
aufgelistet wurden. Die Datei ist eine datierte Allowlist, kein Live-Nachweis
für diesen Abnahmelauf. Sie enthält keine Paid-Modelle. Der App-Runtime-Code
verwendet diese Liste nicht als Provider-Router; die App spricht ausschließlich
Ollama Cloud an.

## 7. Externe Quoten und Kosten

- Ollama-Cloud-Kontingent, Rate-Limits und tatsächliche Kosten sind
  **`NOT_MEASURED`**. Ein früherer Lauf erhielt `402` (Cloud-Guthaben), was eine
  externe Billing-Entscheidung ist und keinen App-Fehler darstellt.
- YouTube/TikTok/Instagram- und API-Anything-Quoten sind ohne echte Zugänge
  **`EXTERNAL_BLOCKED`**.
- Es wird kein kostenpflichtiger Dienst automatisch aktiviert, wenn ein
  kostenloser Dienst ausfällt. Der einzige Ausfallpfad ist die markierte
  deterministische Planung oder ein sichtbarer Fehler.

## 8. Reproduzierbare Nachweise

```bash
node node_modules/vitest/vitest.mjs run \
  tests/k7-free-only.test.ts tests/ai-gateway.test.ts \
  tests/deterministic-agent-output.test.ts tests/phase-j-quota-config.test.ts \
  tests/ollama-security.test.ts
node scripts/security-evidence.mjs
```

Ergebnisse und Lauf-IDs: `docs/security/SECURITY_EVIDENCE.md`,
`docs/testing/evidence/phase-k/security-evidence.json`.

## 9. Restrisiken

- Provider-Quoten und Preise sind nicht live messbar; die Tagesgrenze ist eine
  lokale Obergrenze, keine Garantie gegen externe Abrechnung.
- `OLLAMA_MODEL`/`OLLAMA_MODEL_<AGENT>` sind frei konfigurierbar; ein Operator
  könnte theoretisch ein kostenpflichtiges Modell eintragen. Die Anwendung
  erzwingt keine Modell-Allowlist gegenüber Ollama Cloud.
- Der cgroup-Schutz ist nicht gemergt und damit nicht produktiv verifiziert.
- Kein WAF, kein verteiltes Rate-Limit, keine Live-Überwachung externer Kosten.
