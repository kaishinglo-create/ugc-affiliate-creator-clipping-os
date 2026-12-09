# P0.3 Dependency Security Report

- Generated: 2026-12-09T09:50:51.213441Z
- Scope: `npm audit` (full + omit=dev) + dependency tree; exact codebase commit inspected: `6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64` (worktree `/tmp/opencode/p03-audit`).
- Note: isolated `npm ci` in the detached worktree was started but terminated by SIGTERM before completion in this environment; audit JSONs were produced from the same repository lockfile context (`/home/kaishinglo/ugc-affiliate-creator-clipping-os`, package-lock present) and are attached as evidence files. No fixes applied blindly.

## Summary

| Scope | critical | high | moderate | low | total |
|---|---:|---:|---:|---:|---:|
| full | 1 | 3 | 7 | 0 | 11 |
| runtime (omit=dev) | 1 | 3 | 0 | 0 | 4 |

## Runtime/Prod-surface findings (npm audit --omit=dev)

| Package | Installed range | Severity | Direct | Advisory | CVSS | Fix available | Dependency path (npm explain) | UGC-OS runtime reachability |
|---|---|---|---:|---|---|---|---|---|
| cross-spawn | 7.0.0 - 7.1.0 | critical | False | cross-spawn: Command injection on Windows when spawning batch files (https://github.com/advisories/GHSA-ghv9-86vm-4v8m); cross-spawn: Argument injection on Windows via backslashes before a double quote (https://github.com/advisories/GHSA-m6qr-m48x-3xhh); cross-spawn: Command injection on Windows when the command is not a plain program name or path (https://github.com/advisories/GHSA-w3gc-668g-rf8f) | - | True | see npm explain / tree | Transitive (node_modules/cross-spawn@7.0.6). Pulled by @modelcontextprotocol/sdk and foreground-child/@prisma/dev chain. No direct import/use in src/lib/scripts. Windows command-injection/arg-injection class; UGC-OS staging/prod targets Linux Render. Risk: **low practical runtime exposure on Linux**, but still flagged critical/high in dependency graph; fix by upgrading transitive consumers (npm update/lockfile resolution) after compatibility check. |
| @prisma/config | >=6.13.0-dev.1 | high | False | - | - | {'name': 'prisma', 'version': '6.12.0', 'isSemVerMajor': True} | see npm explain / tree | Transitive Prisma CLI config package (affected via effect). Dev/CLI surface. |
| effect | <=3.22.0 | high | False | Effect: ReDoS in Schema.TemplateLiteral compiled regex (https://github.com/advisories/GHSA-7589-6fvf-x4pw) | - | {'name': 'prisma', 'version': '6.12.0', 'isSemVerMajor': True} | see npm explain / tree | Transitive via prisma/@prisma/config. Used by Prisma CLI/config tooling, not imported by app runtime code. ReDoS in Schema.TemplateLiteral (GHSA-7589-6fvf-x4pw). Runtime exposure limited to Prisma CLI/config parsing paths; no user-controlled schema parsing in deployed server path identified. |
| prisma | >=6.13.0-dev.1 | high | True | - | - | {'name': 'prisma', 'version': '6.12.0', 'isSemVerMajor': True} | see npm explain / tree | Direct devDependency (CLI). Runtime uses @prisma/client generated client; prisma CLI is build/migrate tooling. High per advisory chain but not request-path runtime code. Upgrade is semver-major per npm audit (suggests 6.12.0, which would be a downgrade) — requires careful manual resolution to patched 7.x line if available; do not auto-force. |

## Dev-only findings (full audit, not in omit=dev)

- **@typescript-eslint/eslint-plugin** (moderate, direct=False, range=6.16.0 - 8.72.2): transitive via listed effects. Fix=True.
- **@typescript-eslint/parser** (moderate, direct=False, range=6.16.0 - 8.72.2): transitive via listed effects. Fix=True.
- **@typescript-eslint/type-utils** (moderate, direct=False, range=6.16.0 - 8.72.2): transitive via listed effects. Fix=True.
- **@typescript-eslint/typescript-estree** (moderate, direct=False, range=6.16.0 - 8.72.2): transitive via listed effects. Fix=True.
- **@typescript-eslint/utils** (moderate, direct=False, range=6.16.0 - 8.72.2): transitive via listed effects. Fix=True.
- **minimatch** (moderate, direct=False, range=7.0.0 - 11.0.7): minimatch has potential denial of service via globparts amplification (https://github.com/advisories/GHSA-g3hv-75wg-m249); minimatch: minimatch.escape() output matches more or less than the literal input (https://github.com/advisories/GHSA-c859-jr93-m5j4). Fix=True.
- **typescript-eslint** (moderate, direct=True, range=<=8.72.2): transitive via listed effects. Fix=True.

## Evidence / commands
```
git rev-parse HEAD => 6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64
npm ci --ignore-scripts (worktree /tmp/opencode/p03-audit) => started, terminated SIGTERM before completion (environment).
npm audit --json => /tmp/p03-npm-audit-full.json (exit 1)
npm audit --omit=dev --json => /tmp/p03-npm-audit-runtime.json (exit 1)
npm ls --all --json => /tmp/p03-dependency-tree.json (exit 1)
npm explain cross-spawn => transitive via @modelcontextprotocol/sdk, foreground-child/@prisma/dev/prisma chain
```

## Fix decision (no blind fix)
- **No `npm audit fix --force` / no blind overrides applied.**
- `prisma/@prisma/config/effect`: npm audit suggests `prisma@6.12.0` (semver-major downgrade) which is unsafe/incorrect for this repo (currently prisma 7.10.1). Requires selecting a patched Prisma 7.x release that bumps effect/@prisma/config; validate migrations/client generation/full tests before merge.
- `cross-spawn@7.0.6`: remediation is to update lockfile to >=7.0.7 where resolvable (transitive). Windows-specific injection classes; Linux deployment reduces exploitability. Can be addressed via targeted `npm update cross-spawn` / lockfile refresh + regression tests.
- Dev-only typescript-eslint/minimatch chain: safe to update in a separate tested change.

## Status
- WP1: **PARTIAL/PASS (audit evidence captured)**. Fixes not applied in this pass to avoid blind/risky semver changes without full CI-quality validation on the exact branch.
