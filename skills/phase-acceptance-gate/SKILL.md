---
name: phase-acceptance-gate
description: Verpflichtende Phasenprüfung vor Übergang zur nächsten Phase (Review, Gates, Evidence).
---

# phase-acceptance-gate

Nach jeder Phase (A–Z):
1. Requirements/Acceptance Criteria der Phase gegen tatsächlichen Stand prüfen.
2. Relevante Security/STOP/Integration-Checks durchführen.
3. Quality Gates ausführen (typecheck/lint/build/test/validate wie zutreffend).
4. Findings beheben, retesten, Regressionen prüfen.
5. Evidence und Controller-State aktualisieren; erst dann weiter zur nächsten Phase.
Phase gilt nicht als abgeschlossen bei offenen release-blockierenden Findings ohne dokumentierten Blocker.
