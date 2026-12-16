import { describe, expect, it } from 'vitest';
import { RenderRequestSchema, RenderErrorSchema, RuntimeManifestSchema, SkillManifestSchema, QualityReportSchema, RenderResultSchema, ResourceBudgetSchema } from '../src/render-pipeline-contracts.js';

describe('HF-04 render pipeline contracts', () => {
  it('accepts valid render request (positive)', () => {
    const r = RenderRequestSchema.safeParse({
      version: 'hf.v1', requestId: 'req-1', workspaceId: 'ws-1', profile: 'DRAFT',
      output: { format: 'mp4', fileName: 'out' }, releaseIntent: 'NOT_RELEASED',
      budget: { version: 'hf.v1', timeoutMs: 60000, maxCpuSeconds: 60, maxMemoryBytes: 512*1024*1024, maxPids: 64, maxOutputBytes: 50*1024*1024 },
      composition: { version: 'hf.v1', id: 'comp-1', name: 'demo', timeline: { durationMs: 1000, fps: 30, width: 1080, height: 1920, scenes: [{ id: 's1', startMs: 0, endMs: 1000, layers: [] }] } },
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(RenderRequestSchema.safeParse({
        ...r.data,
        manifestPath: '../../workspace/manifest.json',
      }).success).toBe(false);
    }
  });

  it('rejects path traversal / absolute / url paths (adversarial)', () => {
    const bad = RenderRequestSchema.safeParse({
      version: 'hf.v1', requestId: 'req-1', workspaceId: 'ws-1', profile: 'DRAFT',
      output: { format: 'mp4', fileName: '../evil' }, releaseIntent: 'NOT_RELEASED',
      budget: { version: 'hf.v1', timeoutMs: 60000, maxCpuSeconds: 60, maxMemoryBytes: 512*1024*1024, maxPids: 64, maxOutputBytes: 50*1024*1024 },
      composition: { version: 'hf.v1', id: 'comp-1', name: 'demo', timeline: { durationMs: 1000, fps: 30, width: 1080, height: 1920, scenes: [{ id: 's1', startMs: 0, endMs: 1000, layers: [] }] } },
    });
    expect(bad.success).toBe(false);
  });

  it('rejects invalid version and oversized budgets (negative)', () => {
    expect(RenderErrorSchema.safeParse({ version: 'hf.v2', code: 'X', message: 'x', retryable: false }).success).toBe(false);
    expect(ResourceBudgetSchema.safeParse({ version: 'hf.v1', timeoutMs: 1, maxCpuSeconds: 1, maxMemoryBytes: 1, maxPids: 1, maxOutputBytes: 1 }).success).toBe(false);
  });

  it('validates runtime manifest and skill manifest', () => {
    expect(RuntimeManifestSchema.safeParse({ manifestVersion: 1, policy: { networkIsolationRequired: true, sandboxRequired: true, pinnedBinariesRequired: true, failClosed: true }, binaries: { node: { path: '/usr/bin/node', version: '22', sha256: 'a'.repeat(64), source: 'local', status: 'VERIFIED_LOCAL' } } }).success).toBe(true);
    expect(SkillManifestSchema.safeParse({ version: 'hf.v1', id: 'HF-SKILL-001', name: 'VideoComposition', description: 'x', skillVersion: '1.0.0', inputSchema: 'RenderRequest', outputSchema: 'RenderResult', securityBoundaries: ['no-network'], license: 'internal' }).success).toBe(true);
    expect(SkillManifestSchema.safeParse({ version: 'hf.v1', id: 'BAD', name: 'x', description: 'x', skillVersion: '1', inputSchema: 'x', outputSchema: 'x', securityBoundaries: [], license: 'x' }).success).toBe(false);
  });

  it('requires NOT_RELEASED on result/evidence/quality', () => {
    expect(QualityReportSchema.safeParse({ version: 'hf.v1', ok: true, checks: [], releaseIntent: 'NOT_RELEASED' }).success).toBe(true);
    expect(RenderResultSchema.safeParse({ version: 'hf.v1', requestId: 'r1', ok: false, releaseIntent: 'RELEASED' }).success).toBe(false);
  });
});
