import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dashboard = readFileSync('public/dashboard.js', 'utf8');
const spec = readFileSync('scripts/role-matrix-browser-acceptance.mjs', 'utf8');
const schema = readFileSync('prisma/schema.prisma', 'utf8');

describe('browser role/STOP/workspace matrix contract', () => {
  it('defines exactly the three workspace roles used by the matrix', () => {
    expect(schema).toMatch(/enum MembershipRole \{\s*OWNER\s+ADMIN\s+MEMBER\s*\}/);
    for (const role of ['OWNER', 'ADMIN', 'MEMBER']) expect(spec).toContain(role);
  });
  it('keeps frontend role gates for STOP controls', () => {
    expect(dashboard).toMatch(/can_activate = \(role === 'OWNER' \|\| role === 'ADMIN'\)/);
    expect(dashboard).toMatch(/can_deactivate = role === 'OWNER'/);
  });
  it('keeps negative tenant and backend role assertions in the script', () => {
    expect(spec).toMatch(/crossWorkspaceBlocked/);
    expect(spec).toMatch(/activate\.status\(\) === 403/);
    expect(spec).toMatch(/deactivate\.status\(\) === 403/);
  });
});
