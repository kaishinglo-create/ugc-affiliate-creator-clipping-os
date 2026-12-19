import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync('public/app.js', 'utf8');
const spec = readFileSync('scripts/c01-c18-fullstack-acceptance.mjs', 'utf8');

const CANONICAL_VIEWS = [
  'overview', 'decisions', 'business', 'radar', 'creators', 'clipping', 'kdp', 'agents',
  'jobs', 'knowledge', 'system', 'analytics', 'strategy', 'assets', 'api-integrations',
  'setup', 'audit', 'help',
];

describe('C01–C18 fullstack acceptance contract', () => {
  it('has a title for every view reachable in the cockpit', () => {
    const match = app.match(/const titles = \{([^}]+)\}/);
    expect(match).toBeTruthy();
    for (const view of CANONICAL_VIEWS) {
      const titles = match![1];
      expect(titles.includes(`${view}:`) || titles.includes(`"${view}":`)).toBe(true);
    }
  });

  it('covers all 18 canonical dashboard views in the browser acceptance script', () => {
    for (const view of CANONICAL_VIEWS) {
      expect(spec).toMatch(new RegExp(`\\['${view}',\\s*'[^']+'\\]`));
    }
  });

  it('keeps the honesty and persistence checks active', () => {
    expect(spec).toMatch(/DEMO DATA/);
    expect(spec).toMatch(/persistentRender/);
    expect(spec).toMatch(/pageErrors/);
  });
});
