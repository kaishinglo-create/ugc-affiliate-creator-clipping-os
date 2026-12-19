#!/usr/bin/env node
/**
 * D01 Wiring Matrix generator (Phase B, MT-006 / MT-046 / AUDIT-B-007).
 *
 * Static, read-only analysis of the shipped frontend and backend:
 *  - every navigable view (data-view) -> its loader -> API calls
 *  - every data-action -> its handler branch -> API calls
 *  - every frontend API call -> backend route (method + path)
 *  - per route: auth guard, STOP guard, workspace transaction, audit signal,
 *    rate limit and touched Prisma models
 *
 * Writes:
 *  docs/completion/master-a-t/MASTER_D01_WIRING_MATRIX.json
 *  docs/completion/master-a-t/MASTER_D01_WIRING_MATRIX.md
 *
 * Exit codes:
 *  0 = matrix written, no critical wiring gap
 *  1 = critical wiring gap detected (dead UI action, view not routable,
 *      frontend call without backend route, method mismatch)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(repoRoot, p), 'utf8');

const appJs = read('public/app.js');
const indexHtml = read('public/index.html');
const dashboardJs = read('public/dashboard.js');
const backendSrc = [read('src/index.ts'), read('src/kdp/routes.ts')].join('\n');

const METHOD_RE = /\bmethod\s*:\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i;

function lineOf(source, index) {
  return source.slice(0, index).split('\n').length;
}

/* ---------------------------------------------------------------- backend */

function extractRoutes(source) {
  const re = /\bapp\.(get|post|put|patch|delete)(?:<[^>]*>)?\(\s*(["'`])(\/[^"'`]*)\2/g;
  const matches = [...source.matchAll(re)];
  return matches.map((m, i) => {
    const start = m.index ?? 0;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? source.length) : source.length;
    const body = source.slice(start, end);
    const models = [...new Set([...body.matchAll(/\btx\.([A-Za-z][A-Za-z0-9]*)\./g)].map((x) => x[1]))].sort();
    return {
      method: m[1].toUpperCase(),
      path: m[3],
      line: lineOf(source, start),
      auth: /requireAuthWorkspace\s*\(/.test(body),
      sessionAuth: /verifySession\s*\(/.test(body),
      stopGuard: /(assertStopClear|stopGateActive|stopBlocks)\s*\(/.test(body),
      killSwitch: /isKillSwitchActive|killSwitch/i.test(body),
      workspaceTx: /withWorkspaceTransaction\s*\(/.test(body),
      audit: /writeAuditEvent\s*\(/.test(body),
      rateLimit: /rateLimit\s*:/.test(body),
      approval: /approval|Approval/.test(body),
      operatorRole: /requireOperatorRole\s*\(/.test(body),
      ownerRole: /requireOwnerRole\s*\(/.test(body),
      models,
      delegates: [...new Set([...body.matchAll(/\b(?:await\s+)?([a-z][A-Za-z0-9]*(?:Service|Engine|Pipeline|Adapter|Repository))\s*\./g)].map((x) => x[1]))].sort(),
    };
  });
}

const routes = extractRoutes(backendSrc);

function routeMatches(route, call) {
  const routeSegments = route.path.split('/');
  const callSegments = call.path.split('?')[0].split('/');
  if (call.prefix ? routeSegments.length < callSegments.length : routeSegments.length !== callSegments.length) return false;
  return callSegments.every((segment, index) => {
    const routeSegment = routeSegments[index];
    return routeSegment.startsWith(':') || routeSegment === '*' || routeSegment === segment;
  });
}

/* --------------------------------------------------------------- frontend */

function enclosingFunction(source, index) {
  const before = source.slice(0, index);
  const re = /\n(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/g;
  let last = null;
  for (const m of before.matchAll(re)) last = m[1];
  // also handle `const name = async (...) =>` / `const name = (...) =>`
  const reArrow = /\n(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\(/g;
  let lastArrow = null;
  for (const m of before.matchAll(reArrow)) lastArrow = m[1];
  if (lastArrow && before.lastIndexOf(`const ${lastArrow}`) > before.lastIndexOf(`function ${last}`)) return lastArrow;
  return last || '<top-level>';
}

function extractApiCalls(source, file) {
  const calls = [];
  for (const m of source.matchAll(/\bapi\(\s*(["'`])(\/api\/[^"'`]*)\1/g)) {
    const start = m.index ?? 0;
    const after = source.slice(start + m[0].length);
    const prefix = /^\s*\+/.test(after);
    const nextCall = after.indexOf('api(');
    const window = after.slice(0, nextCall === -1 ? 400 : Math.min(nextCall, 400));
    const explicit = window.match(METHOD_RE);
    calls.push({
      file,
      line: lineOf(source, start),
      path: m[2].replace(/\$\{[^}]*\}/g, ':param'),
      prefix,
      method: explicit ? explicit[1].toUpperCase() : 'GET',
      fn: enclosingFunction(source, start),
    });
  }
  return calls;
}

const appCalls = extractApiCalls(appJs, 'public/app.js');
const dashCalls = extractApiCalls(dashboardJs, 'public/dashboard.js');
const allCalls = [...appCalls, ...dashCalls];

/* views: `const views = {...}` (object may use shorthand properties) */
function extractViews(source) {
  const m = source.match(/const views\s*=\s*\{([^}]*)\}/);
  const map = new Map();
  if (!m) return map;
  for (const raw of m[1].split(',')) {
    const token = raw.trim();
    if (!token) continue;
    const colon = token.indexOf(':');
    const keyPart = colon === -1 ? token : token.slice(0, colon).trim();
    const fnPart = colon === -1 ? token : token.slice(colon + 1).trim();
    const key = keyPart.replace(/^["']|["']$/g, '');
    if (/^[A-Za-z0-9_$-]+$/.test(key)) map.set(key, fnPart.replace(/^["']|["']$/g, ''));
  }
  return map;
}

/** Body of a top-level `function name(...)` declaration. */
function functionBody(source, name) {
  const re = new RegExp(`\\n(?:export\\s+)?(?:async\\s+)?function\\s+${name.replace(/\$/g, '\\$')}\\s*\\(`);
  const m = re.exec(source);
  if (!m) return '';
  const start = m.index;
  const nextRe = /\n(?:export\s+)?(?:async\s+)?function\s+[A-Za-z0-9_$]+\s*\(/g;
  nextRe.lastIndex = start + 1;
  const n = nextRe.exec(source);
  return source.slice(start, n ? n.index : source.length);
}

/** Heuristic UX-state evidence for one view render function (B-009). */
function viewStates(source, fnName) {
  const body = functionBody(source, fnName);
  if (!body) return null;
  return {
    loading: /loadingBlock\(|state\.loading/.test(body),
    empty: /Keine |keine |No |leer|UNBEKANNT|unbekannt/.test(body),
    error: /state\.error|errorText|runMediaAction|try \{/.test(body),
    blocked: /STOP|blockiert|BLOCKIERT|GEPLANT/.test(body),
    lines: body.split('\n').length,
  };
}

function extractNavViews(html) {
  return [...new Set([...html.matchAll(/data-view="([^"]+)"/g)].map((m) => m[1]))];
}

function callsInSnippet(snippet) {
  const out = [];
  for (const m of snippet.matchAll(/\bapi\(\s*(["'`])(\/api\/[^"'`]*)\1/g)) {
    const after = snippet.slice((m.index ?? 0) + m[0].length);
    const nextCall = after.indexOf('api(');
    const window = after.slice(0, nextCall === -1 ? 400 : Math.min(nextCall, 400));
    const explicit = window.match(METHOD_RE);
    out.push(`${explicit ? explicit[1].toUpperCase() : 'GET'} ${m[2].replace(/\$\{[^}]*\}/g, ':param')}`);
  }
  return [...new Set(out)];
}

/* loader attribution: loadView switch cases -> api() calls and load*() calls */
function extractViewLoaders(source) {
  const startIdx = source.indexOf('async function loadView(');
  if (startIdx === -1) return {};
  const body = source.slice(startIdx, startIdx + 9000);
  const caseRe = /\n\s*case "([^"]+)":/g;
  const cases = [...body.matchAll(caseRe)];
  const out = {};
  cases.forEach((m, i) => {
    const start = m.index;
    const end = i + 1 < cases.length ? cases[i + 1].index : body.length;
    const block = body.slice(start, end);
    const own = block.replace(/^\s*case "[^"]+":/, '').trim();
    const loaders = [...new Set([...own.matchAll(/\b(load[A-Za-z0-9_]+)\s*\(/g)].map((x) => x[1]))].filter((n) => n !== 'loadView');
    out[m[1]] = { inline: callsInSnippet(own), loaders, own };
  });
  // A case label with no statements of its own falls through to the next case
  // (`case "a": case "b": ...`). A case that ends immediately with `break;`
  // does NOT fall through and must not inherit the following block.
  const keys = Object.keys(out);
  for (let i = keys.length - 1; i >= 0; i--) {
    const cur = out[keys[i]];
    if (cur.own === '' && i + 1 < keys.length) {
      const next = out[keys[i + 1]];
      cur.inline = next.inline;
      cur.loaders = next.loaders;
      cur.fallthroughTo = keys[i + 1];
    }
  }
  return out;
}


const viewLoaders = extractViewLoaders(appJs);
const viewsMap = extractViews(appJs);
const viewKeys = [...viewsMap.keys()];
const navViews = extractNavViews(indexHtml);

const viewWiring = {};
for (const view of [...new Set([...viewKeys, ...navViews])].sort()) {
  const cfg = viewLoaders[view] || { inline: [], loaders: [] };
  const callFns = new Set([...cfg.loaders]);
  const calls = allCalls.filter((c) => callFns.has(c.fn)).map((c) => `${c.method} ${c.path}`);
  const merged = [...new Set([...(cfg.inline || []), ...calls])];
  const renderFn = viewsMap.get(view) ?? null;
  viewWiring[view] = {
    declarable: viewsMap.has(view),
    navigable: navViews.includes(view),
    renderFn,
    loaderFunctions: [...callFns].sort(),
    fallthroughTo: cfg.fallthroughTo ?? null,
    calls: merged,
    states: renderFn ? viewStates(appJs, renderFn) : null,
    status: viewsMap.has(view) ? 'WIRED' : 'MISSING_RENDER_FN',
  };
}

/* actions: every data-action in markup must be handled by a branch in app.js */
function extractDeclaredActions(source, html) {
  const actions = new Map();
  for (const m of source.matchAll(/data-action=\\?["']([a-zA-Z0-9_-]+)\\?["']/g)) {
    if (!actions.has(m[1])) actions.set(m[1], []);
    actions.get(m[1]).push('public/app.js');
  }
  for (const m of html.matchAll(/data-action="([^"]+)"/g)) {
    if (!actions.has(m[1])) actions.set(m[1], []);
    actions.get(m[1]).push('public/index.html');
  }
  return actions;
}

function matchBalanced(source, openIdx, open = '(', close = ')') {
  let depth = 0;
  for (let i = openIdx; i < source.length; i++) {
    const ch = source[i];
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Handles every `if (...name...)` branch shape used by the click dispatcher:
 * equality, `||` combinations, `else if`, and `name.startsWith("prefix")`.
 */
function extractHandledActions(source) {
  const handled = new Map();
  const ifRe = /\bif\s*\(/g;
  for (const m of source.matchAll(ifRe)) {
    const parenIdx = (m.index ?? 0) + m[0].length - 1;
    const parenEnd = matchBalanced(source, parenIdx);
    if (parenEnd === -1) continue;
    const condition = source.slice(parenIdx + 1, parenEnd);
    if (!/\bname\b/.test(condition)) continue;
    const braceIdx = source.indexOf('{', parenEnd);
    if (braceIdx === -1 || braceIdx - parenEnd > 4) continue;
    const braceEnd = matchBalanced(source, braceIdx, '{', '}');
    if (braceEnd === -1) continue;
    const block = source.slice(braceIdx, braceEnd + 1);
    const calls = callsInSnippet(block);
    const line = lineOf(source, m.index ?? 0);
    const literals = [...condition.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    const prefixes = [...condition.matchAll(/startsWith\(\s*"([^"]+)"\s*\)/g)].map((x) => x[1]);
    for (const literal of literals) {
      if (!handled.has(literal)) handled.set(literal, { line, calls: [], prefix: false });
      const entry = handled.get(literal);
      entry.calls = [...new Set([...entry.calls, ...calls])];
    }
    for (const prefix of prefixes) {
      handled.set(`prefix:${prefix}`, { line, calls, prefix: true, prefixValue: prefix });
    }
  }
  return handled;
}

function actionHandled(action, handled) {
  if (handled.has(action)) return handled.get(action);
  for (const [, value] of handled) {
    if (value.prefix && action.startsWith(value.prefixValue)) return value;
  }
  return null;
}

const declaredActions = extractDeclaredActions(appJs, indexHtml);
const handledActions = extractHandledActions(appJs);

const actions = [...declaredActions.keys()].sort().map((action) => {
  const handler = actionHandled(action, handledActions);
  return {
    action,
    declaredIn: [...new Set(declaredActions.get(action))],
    handled: !!handler,
    handlerLine: handler?.line ?? null,
    calls: handler ? [...new Set(handler.calls)] : [],
  };
});

/* contract matching */
const contractCheck = allCalls.map((call) => {
  const matching = routes.filter((route) => routeMatches(route, call));
  const methodOk = matching.some((route) => route.method === call.method);
  return {
    ...call,
    routeResolved: matching.length > 0,
    methodOk,
    candidates: matching.map((r) => `${r.method} ${r.path}`),
  };
});

const critical = {
  viewsWithoutRenderFn: Object.entries(viewWiring).filter(([, v]) => v.status !== 'WIRED').map(([k]) => k),
  deadActions: actions.filter((a) => !a.handled).map((a) => a.action),
  orphanCalls: [...new Set(contractCheck.filter((c) => !c.routeResolved).map((c) => `${c.method} ${c.path}`))],
  methodMismatch: [...new Set(contractCheck.filter((c) => c.routeResolved && !c.methodOk).map((c) => `${c.method} ${c.path}`))],
};

const informational = {
  viewsWithoutOwnLoader: Object.entries(viewWiring)
    .filter(([, v]) => v.calls.length === 0)
    .map(([k]) => k),
  actionsWithoutApiCall: actions.filter((a) => a.handled && a.calls.length === 0).map((a) => a.action),
};

const matrix = {
  generatedAt: new Date().toISOString(),
  source: {
    frontend: ['public/app.js', 'public/index.html', 'public/dashboard.js'],
    backend: 'src/index.ts',
  },
  counts: {
    routes: routes.length,
    frontendCalls: allCalls.length,
    views: Object.keys(viewWiring).length,
    navViews: navViews.length,
    declaredActions: actions.length,
    handledActions: handledActions.size,
  },
  critical,
  informational,
  views: viewWiring,
  actions,
  calls: contractCheck,
  routes,
};

const outDir = path.join(repoRoot, 'docs/completion/master-a-t');
const outJson = path.join(outDir, 'MASTER_D01_WIRING_MATRIX.json');
const outMd = path.join(outDir, 'MASTER_D01_WIRING_MATRIX.md');

/* ------------------------------------------------------------------ markdown */

const authRoutes = routes.filter((r) => r.path.startsWith('/api/') && !r.auth && !r.sessionAuth);
const mutatingApiRoutes = routes.filter((r) => r.path.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method));
const mutatingWithoutAudit = mutatingApiRoutes.filter((r) => !r.audit && !r.delegates.length);

const md = [];
md.push('# MASTER D01 Wiring Matrix — Phase B (C01–C18 / D01–D07)');
md.push('');
md.push(`Generated: ${matrix.generatedAt}`);
md.push('');
md.push('Static, read-only extraction from the shipped frontend (`public/app.js`, `public/index.html`,');
md.push('`public/dashboard.js`) and the backend route table (`src/index.ts`). Regenerate with:');
md.push('');
md.push('```bash');
md.push('node scripts/audit/d01-wiring-matrix.mjs');
md.push('```');
md.push('');
md.push('## Summary');
md.push('');
md.push(`- Backend routes: **${routes.length}**`);
md.push(`- Frontend API calls: **${allCalls.length}**`);
md.push(`- Views (render + nav): **${Object.keys(viewWiring).length}**`);
md.push(`- Declared UI actions: **${actions.length}** (handled: ${actions.filter((a) => a.handled).length})`);
md.push(`- Frontend calls without backend route: **${critical.orphanCalls.length}**`);
md.push(`- Method mismatches: **${critical.methodMismatch.length}**`);
md.push(`- Dead (unhandled) UI actions: **${critical.deadActions.length}**`);
md.push('');
md.push('## View wiring');
md.push('');
md.push('| View | Render fn | Nav | Loader(s) | API calls | loading | empty | blocked/planned | Status |');
md.push('|---|---|---|---|---|---|---|---|---|');
for (const [view, v] of Object.entries(viewWiring)) {
  const st = v.states;
  const mark = (value) => (st === null ? '—' : value ? 'yes' : '**no**');
  md.push(`| ${view} | ${v.renderFn ?? '—'} | ${v.navigable ? 'yes' : 'no'} | ${v.loaderFunctions.join(', ') || '—'} | ${v.calls.join('<br>') || '—'} | ${mark(st?.loading)} | ${mark(st?.empty)} | ${mark(st?.blocked)} | ${v.status} |`);
}
md.push('');
md.push('`loading` = view renders the shared `loadingBlock()`/`state.loading` affordance;');
md.push('`empty` = view renders an explicit empty/unknown state instead of sample values;');
md.push('`blocked/planned` = view surfaces STOP or a PLANNED marker.');
md.push('');
md.push('Error state is rendered centrally: `renderPage()` shows the `state.error` banner');
md.push('(public/app.js, `Data could not be refreshed`) and the shell badge switches to');
md.push('STALE DATA, so every view inherits the error path without a per-view copy.');
md.push('');
md.push('## Route security/Wiring signals');
md.push('');
md.push('`auth` = handler calls `requireAuthWorkspace`; `session` = handler verifies only the session cookie; `stop` = STOP guard call in handler; `tx` = `withWorkspaceTransaction`; `audit` = `writeAuditEvent`.');
md.push('');
md.push('| Method | Path | Line | auth | session | stop | kill-switch | tx | audit | rate-limit | models |');
md.push('|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of routes) {
  md.push(`| ${r.method} | ${r.path} | ${r.line} | ${r.auth ? '✓' : '—'} | ${r.sessionAuth ? '✓' : '—'} | ${r.stopGuard ? '✓' : '—'} | ${r.killSwitch ? '✓' : '—'} | ${r.workspaceTx ? '✓' : '—'} | ${r.audit ? '✓' : '—'} | ${r.rateLimit ? '✓' : '—'} | ${r.models.join(', ') || '—'} |`);
}
md.push('');
md.push('### `/api/*` routes without interactive auth guard');
md.push('');
if (authRoutes.length === 0) md.push('_none_');
else for (const r of authRoutes) md.push(`- \`${r.method} ${r.path}\` (line ${r.line})`);
md.push('');
md.push('### Mutating `/api/*` routes without audit signal and without service delegation');
md.push('');
if (mutatingWithoutAudit.length === 0) md.push('_none_');
else for (const r of mutatingWithoutAudit) md.push(`- \`${r.method} ${r.path}\` (line ${r.line})`);
md.push('');
md.push('## UI actions');
md.push('');
md.push('| Action | Handled | Handler line | API calls |');
md.push('|---|---|---|---|');
for (const a of actions) md.push(`| ${a.action} | ${a.handled ? 'yes' : '**NO**'} | ${a.handlerLine ?? '—'} | ${a.calls.join('<br>') || '—'} |`);
md.push('');
md.push('## Critical findings');
md.push('');
for (const [key, list] of Object.entries(critical)) {
  md.push(`- **${key}** (${list.length})${list.length ? ': ' + list.slice(0, 40).map((x) => `\`${x}\``).join(', ') : ''}`);
}
md.push('');
md.push('## Informational');
md.push('');
for (const [key, list] of Object.entries(informational)) {
  md.push(`- **${key}** (${list.length})${list.length ? ': ' + list.slice(0, 60).map((x) => `\`${x}\``).join(', ') : ''}`);
}
md.push('');

const criticalCount = Object.values(critical).reduce((sum, list) => sum + list.length, 0);
const markdown = md.join('\n');
const report = {
  ok: criticalCount === 0,
  written: [
    'docs/completion/master-a-t/MASTER_D01_WIRING_MATRIX.json',
    'docs/completion/master-a-t/MASTER_D01_WIRING_MATRIX.md',
  ],
  counts: matrix.counts,
  critical,
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(matrix, null, 2) + '\n');
  fs.writeFileSync(outMd, markdown);
  console.log(JSON.stringify(report, null, 2));
  process.exit(criticalCount === 0 ? 0 : 1);
}

export { matrix, critical, informational, markdown, report, extractRoutes };
