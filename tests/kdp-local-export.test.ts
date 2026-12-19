import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { exportFixtureBook, renderMinimalPdf, renderMinimalEpub } from '../src/kdp/local-export.js';

describe('KDP local deterministic export (fixture)', () => {
  const prev = process.env.UGC_STOP_FILE;
  afterEach(() => {
    if (prev === undefined) delete process.env.UGC_STOP_FILE;
    else process.env.UGC_STOP_FILE = prev;
  });

  it('blocks export when STOP is active before writing artifacts', () => {
    process.env.UGC_STOP_FILE = path.resolve('docs/completion/controller/STOP'); // active stop file
    const out = path.join('/tmp/opencode', `kdp-stop-block-${Date.now()}`);
    expect(() => exportFixtureBook(out, { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text A' }] }))
      .toThrow(/STOP/);
    expect(fs.existsSync(out)).toBe(false);
  });

  it('generates PDF+EPUB+manifest with sha256 when STOP is cleared (isolated env)', () => {
    // isolated scoped override to non-existent path; does not remove repo STOP file
    process.env.UGC_STOP_FILE = path.join('/tmp/opencode', `no-stop-${Date.now()}.flag`);
    const out = path.join('/tmp/opencode', `kdp-vitest-${Date.now()}`);
    const r = exportFixtureBook(out, { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text A' }, { title: 'B', body: 'Text B' }, { title: 'C', body: 'Text C' }] });
    expect(r.artifacts).toHaveLength(2);
    for (const a of r.artifacts) {
      expect(fs.existsSync(a.filePath)).toBe(true);
      const buf = fs.readFileSync(a.filePath);
      expect(buf.length).toBe(a.bytes);
      expect(a.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(buf.length).toBeGreaterThan(100);
    }
    expect(fs.existsSync(r.manifestPath)).toBe(true);
    expect(r.manifestSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('blocks direct render functions when STOP is active', () => {
    process.env.UGC_STOP_FILE = path.resolve('docs/completion/controller/STOP');
    const book = { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text A' }] };
    expect(() => renderMinimalPdf(book)).toThrow(/STOP/);
    expect(() => renderMinimalEpub(book)).toThrow(/STOP/);
  });
});
