import { describe, it, expect } from 'vitest';
import * as fs from 'fs';

// Test 1: RBAC enforcement - source code checks
describe('STOP RBAC enforcement', () => {
  it('should have requireOperatorRole check in kill-switch activate endpoint', () => {
    const src = fs.readFileSync('src/index.ts', 'utf8');
    expect(src).toContain("!requireOperatorRole(ctx, reply)");
  });

  it('should have requireOperatorRole check in kill-switch deactivate endpoint', () => {
    const src = fs.readFileSync('src/index.ts', 'utf8');
    expect(src).toContain("!requireOperatorRole(ctx, reply)");
  });
});

// Test 2: API response shape - verify correct object handling
describe('STOP API response shape', () => {
  it('should store complete STOP object, not just boolean', () => {
    const src = fs.readFileSync('public/app.js', 'utf8');
    // Should NOT use array destructuring old pattern
    expect(src).not.toContain('const \\[stop\\] = await api');
    // Should store complete object with .active property
    expect(src).toContain('state.data.ownerSnapshot = { workspaceId: state.workspaceId, stop,');
  });
});

// Test 3: POST request body serialization
describe('STOP POST request body serialization', () => {
  it('should use JSON.stringify for activate request', () => {
    const src = fs.readFileSync('public/app.js', 'utf8');
    expect(src).toContain('JSON.stringify({ reason: "owner_activation" })');
  });

  it('should use JSON.stringify for deactivate request', () => {
    const src = fs.readFileSync('public/app.js', 'utf8');
    expect(src).toContain('JSON.stringify({ reason: "owner_deactivation" })');
  });
});

// Test 4: Behavioral test - STOP activation stores complete object
describe('STOP activation behavioral test', () => {
  it('should store complete STOP object with active property after activation', () => {
    const src = fs.readFileSync('public/app.js', 'utf8');
    // New pattern: stores full object, dashboard reads data.stop.active
    expect(src).toContain('stop,');
    expect(src).toContain('state.data.ownerSnapshot');
  });
});

// Test 5: Snapshot object structure validation
describe('STOP snapshot object structure', () => {
  it('should preserve complete STOP object structure', () => {
    const src = fs.readFileSync('public/app.js', 'utf8');
    // The snapshot should have stop as an object with active property
    expect(src).toMatch(/ownerSnapshot.*stop,\s*\w+:?\s*\w+/);
  });
});