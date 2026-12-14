import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const spec = readFileSync('scripts/responsive-18x5-acceptance.mjs', 'utf8');

describe('responsive 18x5 matrix contract', () => {
  it('covers all 18 canonical views and 5 viewports', () => {
    expect(spec).toMatch(/1440, 900.*1920, 1080.*1280, 800.*768, 1024.*390, 844/s);
    const views = spec.match(/'overview'[^\]]+/)?.[0] ?? '';
    for (const v of ['overview', 'decisions', 'business', 'radar', 'creators', 'clipping', 'kdp', 'agents', 'jobs', 'knowledge', 'system', 'analytics', 'strategy', 'assets', 'api-integrations', 'setup', 'audit', 'help']) {
      expect(views).toContain(`'${v}'`);
    }
  });
  it('keeps overflow and honesty assertions', () => {
    expect(spec).toMatch(/noOverflow/);
    expect(spec).toMatch(/honest/);
    expect(spec).toMatch(/noPageErrors/);
  });
});
