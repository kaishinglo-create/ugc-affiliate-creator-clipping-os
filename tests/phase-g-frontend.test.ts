import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const html = readFileSync(`${root}public/index.html`, 'utf8');
const js = readFileSync(`${root}public/app.js`, 'utf8');

describe('Phase G frontend wiring', () => {
  it('exposes the Phase G Studio navigation entry', () => {
    expect(html).toContain('data-view="phaseg"');
  });

  it('registers the view and all backend-backed actions', () => {
    expect(js).toContain('phaseg,');
    for (const action of ['phaseg-youtube', 'phaseg-trending', 'phaseg-creators', 'phaseg-score', 'phaseg-sources', 'phaseg-profiles', 'phaseg-quality']) {
      expect(js).toContain(action);
    }
  });
});

describe('Phase K rights confirmation wiring', () => {
  it('requires confirmation before release and pipeline dispatch and avoids duplicate output IDs', () => {
    expect(js).toContain('if (!window.confirm(');
    expect(js).toContain('if (!rightsFile) throw new Error("MEDIA_FILE_REQUIRED")');
    expect(js).toContain('throw new Error("RIGHTS_NOT_VERIFIED")');
    expect(js).toContain('phasegHighlights');
    expect(js).not.toContain('highlights: []');
    expect(js).toContain('sourceName: rightsFile, outputPrefix: "studio"');
    expect(js.match(/id="phaseg-output"/g)).toHaveLength(1);
  });
});
