# Master Owner Decisions

Generated: 2026-12-09T20:57:09.020339+01:00

| ID | Question | Scope | Options | Recommended | Security | Cost | Blocked Tasks | Independent Tasks | If no decision |
|---|---|---|---|---|---|---|---|---|---|
| OD-001 | Activate proposed master execution controller? | Controller activation/migration | Approve migration+activation; Reject/keep current; Request schema revision | Request schema revision then approve migration | High (controls execution authority) | None | 1 | ['All planning/read-only verification'] | No activation; planning remains proposal only. |
| OD-002 | KDP scope: implement now vs keep planned? | R / B12 | Keep planned; Approve MVP scope; Defer | Keep planned until P0/P1 stable | Medium (external publishing/compliance) | Possible external/tooling costs | 1 | ['KDP planning/evidence tasks'] | R remains planned/honest only. |
| OD-003 | Creator business scope beyond basic entities? | M / B10 | MVP workflow only; Full creator suite; Defer | MVP workflow decomposition first | Low-medium | Unknown | 1 | ['M decomposition/contract audit'] | M remains partial. |
| OD-004 | Financial KPI/cross-business metric definitions? | O/S / B13/B16 | Approve KPI set; Use minimal existing metrics only | Minimal existing real metrics only | Low (truthfulness/governance) | None | 1 | ['Existing metric verification'] | No new KPI claims; existing metrics only. |
| OD-005 | Allow local model downloads/hardware runtime actions? | P / B14 | Disallow; Allow specific models/hardware actions; Allow with limits | Allow specific actions with explicit approval and no paid services | Medium (supply chain/runtime) | Disk/time/power | 1 | ['Fail-closed runtime verification'] | Runtime remains fail-closed/not configured where absent. |
| OD-006 | Allow live provider connections/OAuth/publishing? | F/H/B09/B11 | Disallow; Allow selected providers with credentials | Disallow until P0 security closed | High (external side effects/secrets) | Possible provider/API costs | 1 | ['Local contract/security verification'] | External integrations remain NOT_CONFIGURED/blocked. |
| OD-007 | Production release/deploy approval? | T / B18 | Hold; Approve after gates | Hold until P0/P1 green and owner review | Critical | Deployment/ops cost | 1 | ['Read-only verification/gate planning'] | No production release. |
