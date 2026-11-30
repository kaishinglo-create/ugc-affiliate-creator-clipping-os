# K.7 — Free-only Betrieb (2026-11-30)

Branch `main` (uncommittete Änderungen), Basis `a159c83` · Freeze
`1950ec57084bc4573e89c09930145b4ce618fc5001fd9e1337f404783c2f6fc7`
(305 Dateien).

Ausführlicher Audit: `docs/security/FREE_ONLY_OPERATION.md`.

## 1. Ergebnis

- Genau eine KI-Provider-Implementierung: `OllamaCloudProvider` in
  `src/ai/provider.ts`. `defaultProvider()` liefert nur diese Instanz.
- Keine Paid-SDKs in `package.json` (`openai`, `@anthropic-ai/sdk`,
  `@google/generative-ai`, `cohere-ai`, `groq-sdk`, `replicate`, `mistralai`).
- Keine Paid-Endpunkte im Anwendungscode (`src/` ohne `src/generated`).
- `.env.example` enthält `OLLAMA_API_KEY`, aber keine Paid-Provider-Keys.
- Keine Billing-/Abo-/Zahlungsroute; Audit-Kostenmetadaten sind
  `not-supplied-by-provider`, keine erfundenen Kosten.
- Kein automatischer Wechsel zu einem kostenpflichtigen Dienst bei Ausfall
  eines freien Dienstes.

## 2. Getestete Semantik

| Prüfung | Ergebnis |
|---|---|
| Standard-Tageslimit 100/Workspace/UTC-Tag | PASS |
| `AI_MAX_DAILY_REQUESTS_PER_WORKSPACE` überschreibt `OLLAMA_…` | PASS |
| `0`, negativ, nicht-numerisch, Dezimal → KI deaktiviert | PASS |
| `AGENT_AI_MODE=off` → deterministische Ausgabe, kein Provider-Aufruf | PASS |
| `auto` ohne Konfiguration → markierter Fallback `ai_unconfigured` | PASS |
| `required` ohne Konfiguration → sichtbarer Fehler `AI_NOT_CONFIGURED` | PASS |
| Budget erschöpft → markierter Fallback `budget_exhausted`, kein Aufruf | PASS |
| Provider-/Validierungsfehler → Fehler wird propagiert, kein Fallback | PASS |
| Free-Model-Allowlist datiert, keine Paid-Modelle, kein Live-Claim | PASS |

Test `tests/k7-free-only.test.ts` **5/5**. Zusätzlich bestehen
`tests/ai-gateway.test.ts`, `tests/deterministic-agent-output.test.ts` und
`tests/phase-j-quota-config.test.ts`.

## 3. Rate- und Ressourcenlimits

| Limit | Wert |
|---|---|
| Globale API-Rate | 100 Anfragen/Minute |
| Login/Signup | 10 Anfragen/Minute |
| Request-Body | Fastify-Default 1 MB |
| Medien-Upload | 8 MB Default, hart max. 32 MB |
| KI/Tag/Workspace | 100, `0` deaktiviert |
| cgroup-Profil | lokaler Inhalt aus PR #100, **nicht gemergt**, `APPROVAL_PENDING` |

## 4. Externe Quoten

- Ollama-Cloud-Kontingent, Rate-Limits und tatsächliche Kosten:
  **`NOT_MEASURED`**. Ein früherer `402` ist eine externe
  Billing-Entscheidung, kein App-Fehler.
- YouTube/TikTok/Instagram/API-Anything: **`EXTERNAL_BLOCKED`** ohne echte
  Zugänge; keine Live-Verifikation.
- Kein kostenpflichtiger Fallback ist implementiert oder aktivierbar.

## 5. Restrisiken

- `OLLAMA_MODEL`/`OLLAMA_MODEL_<AGENT>` sind frei konfigurierbar. Die
  Anwendung erzwingt gegenüber Ollama Cloud keine Modell-Allowlist; ein
  Operator könnte theoretisch ein kostenpflichtiges Modell eintragen.
- Die Tagesgrenze ist eine lokale Obergrenze, keine Garantie gegen externe
  Abrechnung.
- PR #100 (cgroup) ist offen; der cgroup-Schutz ist nicht produktiv
  verifiziert.

## 6. Status

**PHASE_K7_LOCAL_VERIFIED** — Free-only-Invarianten sind implementiert,
getestet und gescannt. Externe Quoten bleiben unbekannt/nicht messbar; kein
Commit/Push/Merge.
