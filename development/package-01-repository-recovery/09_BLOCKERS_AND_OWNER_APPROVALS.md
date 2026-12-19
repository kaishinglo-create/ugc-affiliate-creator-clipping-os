# 09 Blockers and Owner Approvals

| ID | Typ | Blocker | Impact | Needed | Status |
|---|---|---|---|---|---|
| B-P01-001 | Approval/Infra | Durable copy exists under `~/.local/share/ugc-os-recovery/package-01/2026-12-14/` but auto-external-sync exclusion not provably enforced | Recovery-Dauerhaftigkeit | Owner-Entscheidung: externen sicheren Speicherort bestätigen | OPEN (mitigated) |
| B-P01-002 | Access | Rulesets/CI-run-details nicht vollständig tief geprüft; Branch protection gelesen | Etappe 01.2 teilweise | optional read-only API vertiefen | PARTIAL |
| B-P01-003 | DB/Evidence | 2 DB-only Migrationen ohne lokale Originaldatei | SEC-001 | SHA256-verifizierte Originale | **RESOLVED (found in stashes, verified, isolated branch commit 20ffb0a)** |
| B-P01-004 | DB | Remotion Enum Migration lokal vorhanden aber nicht auf bestehender DB angewendet | Remotion runtime blocked | Separate Owner-Freigabe + Backup + Rollback-Plan + isolated test DB | OPEN |
| B-P01-005 | Build | `tsc --noEmit` PASS (exit 0) im integration worktree; früherer "TIMEOUT" war Tool-Timeout, kein TS-Fehler. Vollständiger Build-Repro (2x) noch nicht dokumentiert. | Reproduzierbarkeit | 2x build evidence auf gleichem Stand | PARTIAL |
| B-P01-006 | Runtime/E2E | Agnes Source/Runtime nicht vorhanden; Zero-Cost E2E braucht autorisierten Provider/Key | Agnes Abschluss | Source-Pin + autorisierte free config | OPEN |
| B-P01-007 | PR risk | PR #143 CONFLICTING/DRAFT | Overlap | nicht anfassen | OPEN (known) |

## Bestätigungen
- Kein direkter Main-Push. Kein Merge. Kein Deployment/Publishing.
- Keine produktiven DB-Änderungen. Keine Paid-Provider.
- Keine destruktiven Git-Kommandos. Keine Secrets übertragen.
- Keine Stashes angewendet/gelöscht. Keine bestehenden Worktrees verändert/gelöscht.
