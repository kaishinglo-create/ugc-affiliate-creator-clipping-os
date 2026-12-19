import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('public/index.html', 'utf8');
const acceptance = readFileSync('scripts/owner-cockpit-visual-acceptance.mjs', 'utf8');

describe('owner cockpit canonical group contract', () => {
  it('renders exactly six main groups plus one separate legacy group', () => {
    const main = html.match(/<details class="owner-group"/g) ?? [];
    const legacy = html.match(/<details class="owner-group owner-group-legacy"/g) ?? [];
    expect(main).toHaveLength(6);
    expect(legacy).toHaveLength(1);
  });

  it('acceptance counts only main groups and still requires the legacy group', () => {
    expect(acceptance).toContain("details.owner-group:not(.owner-group-legacy)");
    expect(acceptance).toContain("details.owner-group.owner-group-legacy");
    expect(acceptance).toContain("details.owner-group.owner-group-legacy').evaluate(el => !el.open)");
    expect(acceptance).toMatch(/groups===6/);
    expect(acceptance).toMatch(/legacyGroups===1/);
  });

  it('uses the shipped quick-action and assistant-suggestion selectors', () => {
    const quick = html.match(/<button class="btn qa-btn" data-view=/g) ?? [];
    const suggestions = html.match(/<button class="assistant-suggestion" data-assistant-prompt=/g) ?? [];
    expect(quick).toHaveLength(6);
    expect(suggestions).toHaveLength(5);
    expect(acceptance).toContain('.quick-actions button[data-view]');
    expect(acceptance).toContain('#owner-assistant button[data-assistant-prompt]');
    expect(acceptance).toMatch(/quickLinks===6/);
    expect(acceptance).toMatch(/assistantLinks===5/);
  });

  it('assistant toggle test normalizes desktop auto-open before asserting', () => {
    expect(acceptance).toMatch(/assistant\.isVisible\(\)/);
    expect(acceptance).toMatch(/state: 'hidden'/);
    expect(acceptance).toMatch(/state: 'visible'/);
  });
});
