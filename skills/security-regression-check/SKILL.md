---
name: security-regression-check
description: Prüft AuthZ, RBAC, RLS, Workspace-Isolation, Input-Validation, Secrets, Security-Header.
---

# security-regression-check

- Fokus: `requireAuthWorkspace`, `withWorkspaceTransaction`, RLS-Migrationen, Header/CORS/Rate-Limits in `src/index.ts`, Secret-Zugriffe nur serverseitig.
- Negative Tests: fehlender/fremder Workspace-Kontext, ungültige Tokens, Path/Injection-Versuche wo relevant.
- Keine Security-Gates abschwächen; Findings mit Schweregrad und Fix-Vorschlag.
