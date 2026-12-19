import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('Remotion Studio UI', () => {
  it('studio page exists and contains key controls', () => {
    const p = 'public/studio/remotion/index.html';
    expect(existsSync(p)).toBe(true);
    const html = readFileSync(p, 'utf8');
    expect(html).toContain('Remotion Studio');
    expect(html).toContain('/api/remotion/templates');
    expect(html).toContain('/api/remotion/render');
    expect(html).toContain('id="compositionId"');
    expect(html).toContain('id="props"');
    expect(html).toContain('id="enqueue"');
    expect(html).toContain('id="status"');
    // Must not claim fake success
    expect(html.toLowerCase()).not.toContain('render complete');
  });

  it('cockpit nav links to Remotion Studio', () => {
    const html = readFileSync('public/index.html', 'utf8');
    expect(html).toContain('/studio/remotion');
    expect(html).toContain('Remotion Studio');
  });
});
