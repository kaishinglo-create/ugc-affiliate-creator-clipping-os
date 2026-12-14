import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const cfg = JSON.parse(readFileSync('config/budget-profiles.inactive.json', 'utf8'));
const spec = JSON.parse(readFileSync('infra/aws-render-worker/worker-spec.json', 'utf8'));

describe('inactive budget profiles and render worker preparation', () => {
  it('keeps all operating profiles inactive', () => {
    expect(cfg.status).toBe('INACTIVE_TEMPLATE');
    for (const p of ['BOOTSTRAP', 'STARTER', 'BUSINESS', 'GROWTH']) {
      expect(cfg.profiles[p].active).toBe(false);
      expect(cfg.profiles[p].monthlyTotal).toBeGreaterThan(0);
    }
    expect(cfg.profiles.STARTER.monthlyTotal).toBe(250);
  });
  it('requires pre-call estimation, reservation and hard stops', () => {
    expect(cfg.enforcement.estimateBeforeCall).toBe(true);
    expect(cfg.enforcement.reserveBeforeCall).toBe(true);
    expect(cfg.enforcement.blockOnMissingApproval).toBe(true);
    expect(cfg.enforcement.blockOnExceededBudget).toBe(true);
  });
  it('documents the AWS worker as prepared but not provisioned', () => {
    expect(spec.status).toBe('PREPARED_NOT_PROVISIONED');
    expect(spec.maxRuntimeMinutes).toBeGreaterThan(0);
    expect(spec.maxConcurrentRenders).toBe(1);
    expect(spec.requiredOwnerApprovals).toContain('aws_spend');
  });
});
