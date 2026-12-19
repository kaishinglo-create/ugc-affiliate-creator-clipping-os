import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { exportFixtureBook, renderMinimalPdf, renderMinimalEpub } from '../src/kdp/local-export.js';

describe('KDP local deterministic export (fixture)', () => {
  const prev = process.env.UGC_STOP_FILE;
  afterEach(() => {
    if (prev === undefined) delete process.env.UGC_STOP_FILE;
    else process.env.UGC_STOP_FILE = prev;
  });

  it('blocks export when STOP is active before writing artifacts', () => {
    const stopFile = path.join('/tmp/opencode', `kdp-stop-${Date.now()}.flag`);
    fs.mkdirSync(path.dirname(stopFile), { recursive: true });
    fs.writeFileSync(stopFile, 'STOP');
    process.env.UGC_STOP_FILE = stopFile; // isolated active STOP (CI-safe)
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
    const stopFile = path.join('/tmp/opencode', `kdp-stop-render-${Date.now()}.flag`);
    fs.mkdirSync(path.dirname(stopFile), { recursive: true });
    fs.writeFileSync(stopFile, 'STOP');
    process.env.UGC_STOP_FILE = stopFile;
    const book = { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text A' }] };
    expect(() => renderMinimalPdf(book)).toThrow(/STOP/);
    expect(() => renderMinimalEpub(book)).toThrow(/STOP/);
  });

  it('blocks the next export when STOP becomes active between exports', () => {
    const stopFile = path.join('/tmp/opencode', `kdp-stop-midflight-${Date.now()}.flag`);
    fs.mkdirSync(path.dirname(stopFile), { recursive: true });
    process.env.UGC_STOP_FILE = stopFile; // cleared (file absent)
    const out = path.join('/tmp/opencode', `kdp-midflight-${Date.now()}`);
    const book = { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text A' }] };
    const r = exportFixtureBook(out, book);
    expect(r.artifacts.length).toBe(2);
    // activate STOP between exports
    fs.writeFileSync(stopFile, 'STOP');
    const out2 = path.join('/tmp/opencode', `kdp-midflight-blocked-${Date.now()}`);
    expect(() => exportFixtureBook(out2, book)).toThrow(/STOP/);
    expect(fs.existsSync(out2)).toBe(false);
  });

  it('blocks finalization and removes temporary files if STOP activates during the manifest write', () => {
    const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kdp-finalize-stop-'));
    const stopFile = path.join(testDir, 'STOP');
    const out = path.join(testDir, 'export');
    process.env.UGC_STOP_FILE = stopFile;
    const originalWrite = fs.writeFileSync.bind(fs);
    const spy = vi.spyOn(fs, 'writeFileSync').mockImplementation((...args: Parameters<typeof fs.writeFileSync>) => {
      originalWrite(...args);
      if (String(args[0]) === path.join(out, 'manifest.json.tmp')) {
        originalWrite(stopFile, 'STOP');
      }
    });
    try {
      const book = { title: 'Fixture', author: 'UGC OS', language: 'de', chapters: [{ title: 'A', body: 'Text' }] };
      expect(() => exportFixtureBook(out, book)).toThrow(/STOP_ACTIVE/);
      expect(fs.existsSync(stopFile)).toBe(true);
      expect(fs.readdirSync(out)).toEqual([]);
    } finally {
      spy.mockRestore();
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

});
