/**
 * HyperFrames free-only guard (G4/G5 HF-01 repair).
 *
 * Pure functions only — no imports from runtime/sandbox to keep this module
 * side-effect free and reusable by both layers.
 */

// Telemetry/auto-install opt-outs that are injected into every child env.
export const HYPERFRAMES_OPT_OUT_ENV = {
  HYPERFRAMES_NO_TELEMETRY: '1',
  DO_NOT_TRACK: '1',
  HYPERFRAMES_NO_UPDATE_CHECK: '1',
  HYPERFRAMES_NO_AUTO_INSTALL: '1',
  HYPERFRAMES_SKIP_SKILLS: '1',
  HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
} as const;

export type RemoteScanResult = { blocked: boolean; kind?: string };

type SchemeKind = 'HTTPS' | 'HTTP' | 'PROTOCOL_RELATIVE' | 'FILE';

function classifyRemoteScheme(raw: string): SchemeKind | null {
  const v = raw.trim();
  if (/^https:\/\//i.test(v)) return 'HTTPS';
  if (/^http:\/\//i.test(v)) return 'HTTP';
  if (/^\/\//.test(v)) return 'PROTOCOL_RELATIVE';
  if (/^file:/i.test(v)) return 'FILE';
  // data: is intentionally allowed (inline, no network fetch).
  return null;
}

/**
 * Scan HTML for network references ONLY inside URL contexts:
 * - attributes src/href/poster/action/data/background
 * - CSS url(...) and @import
 * - fetch("...") and dynamic import("...")
 *
 * Returns only a kind (never the URL itself) to avoid leaking content into logs.
 */
export function scanHtmlForRemoteRefs(html: string): RemoteScanResult {
  // 1. HTML attributes with URL values (double/single/unquoted).
  const attrRe = /(?<![\w-])(src|href|poster|action|data|background)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
  for (const m of html.matchAll(attrRe)) {
    const attr = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    const kind = classifyRemoteScheme(value);
    if (kind) return { blocked: true, kind: `ATTR_${attr.toUpperCase()}_${kind}` };
  }

  // 2. CSS url(...) references.
  const urlRe = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
  for (const m of html.matchAll(urlRe)) {
    const value = m[1] ?? m[2] ?? m[3] ?? '';
    const kind = classifyRemoteScheme(value);
    if (kind) return { blocked: true, kind: `CSS_URL_${kind}` };
  }

  // 3. CSS @import references (bare string or url(...); url() already handled above).
  const importRe = /@import\s+(?:"([^"]*)"|'([^']*)'|([^;\s)]+))/gi;
  for (const m of html.matchAll(importRe)) {
    const value = m[1] ?? m[2] ?? m[3] ?? '';
    const kind = classifyRemoteScheme(value);
    if (kind) return { blocked: true, kind: `CSS_IMPORT_${kind}` };
  }

  // 4. fetch("...") with a string literal.
  const fetchRe = /\bfetch\s*\(\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/gi;
  for (const m of html.matchAll(fetchRe)) {
    const value = m[1] ?? m[2] ?? m[3] ?? '';
    const kind = classifyRemoteScheme(value);
    if (kind) return { blocked: true, kind: `FETCH_${kind}` };
  }

  // 5. Dynamic import("...") with a string literal.
  const dynImportRe = /\bimport\s*\(\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/gi;
  for (const m of html.matchAll(dynImportRe)) {
    const value = m[1] ?? m[2] ?? m[3] ?? '';
    const kind = classifyRemoteScheme(value);
    if (kind) return { blocked: true, kind: `DYNAMIC_IMPORT_${kind}` };
  }

  return { blocked: false };
}
