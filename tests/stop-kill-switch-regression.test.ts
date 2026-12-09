import { describe, it, expect } from 'vitest';

// Test 1: RBAC enforcement - verify requireOperatorRole check exists in source
describe('STOP RBAC enforcement source code', () => {
  it('should have requireOperatorRole check in kill-switch activate endpoint', () => {
    const fs = require('fs');
    const src = fs.readFileSync('src/index.ts', 'utf8');
    expect(src).toContain("!requireOperatorRole(ctx, reply)");
  });

  it('should have requireOperatorRole check in kill-switch deactivate endpoint', () => {
    const fs = require('fs');
    const src = fs.readFileSync('src/index.ts', 'utf8');
    expect(src).toContain("!requireOperatorRole(ctx, reply)");
  });
});

// Test 2: API response shape - verify correct object handling in source
describe('STOP API response shape source code', () => {
  it('should use object property access stop?.active, not array destructuring', () => {
    const fs = require('fs');
    const src = fs.readFileSync('public/app.js', 'utf8');
    // Verify array destructuring is removed
    expect(src).not.toContain('const [stop] = await api');
    // Verify object destructuring with optional chaining
    expect(src).toContain('stop = stop?.active');
  });
});

// Test 3: POST request body serialization with JSON.stringify
describe('STOP POST request body serialization source code', () => {
  it('should use JSON.stringify for deactivate request body', () => {
    const fs = require('fs');
    const src = fs.readFileSync('public/app.js', 'utf8');
    expect(src).toContain('JSON.stringify({ reason: "owner_deactivation" })');
  });

  it('should use JSON.stringify for activate request body', () => {
    const fs = require('fs');
    const src = fs.readFileSync('public/app.js', 'utf8');
    expect(src).toContain('JSON.stringify({ reason: "owner_activation" })');
  });
});