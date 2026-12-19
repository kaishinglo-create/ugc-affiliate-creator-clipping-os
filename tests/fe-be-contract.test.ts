import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * B1 contract guard: every API path the shipped frontend calls must resolve to
 * a route the backend actually registers, with the HTTP method the frontend
 * uses. This is a static check of `public/app.js` against `src/index.ts`; it
 * needs no server and fails when either side drifts.
 */
const frontendSource = readFileSync(fileURLToPath(new URL('../public/app.js', import.meta.url)), 'utf8');
const backendSources = [
  readFileSync(fileURLToPath(new URL('../src/index.ts', import.meta.url)), 'utf8'),
  readFileSync(fileURLToPath(new URL('../src/kdp/routes.ts', import.meta.url)), 'utf8'),
];
const backendSource = backendSources.join('\n');

type ApiCall = { path: string; prefix: boolean; method: string };
type Route = { method: string; path: string };

const HTTP_METHOD_RE = /method\s*:\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i;

function frontendCalls(source: string): ApiCall[] {
  const calls: ApiCall[] = [];
  for (const match of source.matchAll(/\bapi\(\s*(["'`])(\/api\/[^"'`]*)\1/g)) {
    const after = source.slice((match.index ?? 0) + match[0].length);
    // `api("/api/x/" + id)` is a prefix; `api("/api/x")` must match exactly.
    const prefix = /^\s*\+/.test(after);
    // Only look at this call's own options object, never past the next api( call.
    const nextCall = after.indexOf('api(');
    const window = after.slice(0, nextCall === -1 ? 400 : Math.min(nextCall, 400));
    const explicit = window.match(HTTP_METHOD_RE);
    calls.push({
      path: match[2].replace(/\$\{[^}]*\}/g, ':param'),
      prefix,
      method: explicit ? explicit[1].toUpperCase() : 'GET',
    });
  }
  return calls;
}

function backendRoutes(source: string): Route[] {
  const routes: Route[] = [];
  for (const match of source.matchAll(/\bapp\.(get|post|put|patch|delete)(?:<[^>]*>)?\(\s*(["'`])(\/[^"'`]*)\2/g)) {
    routes.push({ method: match[1].toUpperCase(), path: match[3] });
  }
  return routes;
}

function segments(path: string): string[] {
  return path.split('/');
}

/** A route segment satisfies a frontend segment when it is equal or a `:param`. */
function segmentMatches(routeSegment: string, frontendSegment: string): boolean {
  return routeSegment.startsWith(':') || routeSegment === '*' || routeSegment === frontendSegment;
}

function routeMatches(route: Route, call: ApiCall): boolean {
  const routeSegments = segments(route.path);
  const callSegments = segments(call.path.split('?')[0]);
  if (call.prefix ? routeSegments.length < callSegments.length : routeSegments.length !== callSegments.length) {
    return false;
  }
  return callSegments.every((segment, index) => segmentMatches(routeSegments[index], segment));
}

const calls = frontendCalls(frontendSource);
const routes = backendRoutes(backendSource);

describe('frontend/backend API contract', () => {
  it('extracts a non-trivial contract sample from both sides', () => {
    expect(calls.length).toBeGreaterThanOrEqual(90);
    expect(routes.length).toBeGreaterThanOrEqual(250);
    expect(new Set(calls.map((call) => call.path)).size).toBeGreaterThanOrEqual(70);
  });

  it('resolves every frontend API path to a registered backend route', () => {
    const unmatched = calls
      .filter((call) => !routes.some((route) => routeMatches(route, call)))
      .map((call) => `${call.prefix ? 'prefix ' : ''}${call.path}`);
    expect([...new Set(unmatched)]).toEqual([]);
  });

  it('uses the same HTTP method as the backend for every frontend call', () => {
    const mismatched = calls
      .filter((call) => {
        const matching = routes.filter((route) => routeMatches(route, call));
        return matching.length > 0 && !matching.some((route) => route.method === call.method);
      })
      .map((call) => `${call.method} ${call.path}`);
    expect([...new Set(mismatched)]).toEqual([]);
  });

  it('keeps every frontend call inside the /api namespace', () => {
    expect(calls.every((call) => call.path.startsWith('/api/'))).toBe(true);
    expect(routes.some((route) => route.path === '/api/auth/me')).toBe(true);
  });
});
