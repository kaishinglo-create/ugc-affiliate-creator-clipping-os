import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
describe('five-agent affiliate workflow dry-run', () => {
  it('keeps every stage explicitly simulated', () => {
    const spec = readFileSync('scripts/agent-workflow-dryrun.mjs', 'utf8');
    for (const a of ['supervisor', 'product-research', 'script-writer', 'content-producer', 'quality-controller']) expect(spec).toContain(a);
    expect(spec).toContain('SIMULATED_NO_MODEL_CONNECTION');
    expect(spec).not.toContain('LIVE_VERIFIED');
  });
});
