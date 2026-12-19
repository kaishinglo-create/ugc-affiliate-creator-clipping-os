import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  AssetManifestSchema,
  CompositionSchema,
  CONTRACT_VERSION,
  QualityReportSchema,
  RenderErrorSchema,
  RenderEvidenceSchema,
  RenderRequestSchema,
  RenderResultSchema,
  ResourceBudgetSchema,
  RuntimeManifestSchema,
  SceneSchema,
  SkillManifestSchema,
  TimelineSchema,
} from '../src/render-pipeline-contracts.js';

const fixtures = new URL('./fixtures/hyperframes/v1/', import.meta.url);
const schemasDirectory = new URL('../contracts/hyperframes/v1/', import.meta.url);

function readFixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(name, fixtures), 'utf8'));
}

describe('HF-04 render pipeline contracts', () => {
  it('accepts the positive v1 request fixture', () => {
    const request = RenderRequestSchema.parse(readFixture('render-request.valid.json'));
    expect(RenderRequestSchema.safeParse(request).success).toBe(true);
    expect(RenderRequestSchema.safeParse({
      ...request,
      manifestPath: '../../workspace/manifest.json',
    }).success).toBe(false);
  });

  it('rejects future contract versions and path traversal fixtures', () => {
    expect(RenderRequestSchema.safeParse(readFixture('render-request.future-version.json')).success).toBe(false);
    expect(RenderRequestSchema.safeParse(readFixture('render-request.path-traversal.json')).success).toBe(false);
  });

  it('rejects invalid versions and oversized resource budgets', () => {
    expect(RenderErrorSchema.safeParse({
      version: 'hf.v2',
      code: 'X',
      message: 'x',
      retryable: false,
    }).success).toBe(false);
    expect(ResourceBudgetSchema.safeParse({
      version: CONTRACT_VERSION,
      timeoutMs: 1,
      maxCpuSeconds: 1,
      maxMemoryBytes: 1,
      maxPids: 1,
      maxOutputBytes: 1,
    }).success).toBe(false);
  });

  it('validates runtime and skill manifests', () => {
    expect(RuntimeManifestSchema.safeParse({
      manifestVersion: 1,
      policy: {
        networkIsolationRequired: true,
        sandboxRequired: true,
        pinnedBinariesRequired: true,
        failClosed: true,
      },
      binaries: {
        node: {
          path: '/usr/bin/node',
          version: '22',
          sha256: 'a'.repeat(64),
          source: 'local',
          status: 'VERIFIED_LOCAL',
        },
      },
    }).success).toBe(true);
    expect(SkillManifestSchema.safeParse({
      version: CONTRACT_VERSION,
      id: 'HF-SKILL-001',
      name: 'VideoComposition',
      description: 'Compose a local video from approved assets.',
      skillVersion: '1.0.0',
      inputSchema: 'RenderRequest',
      outputSchema: 'RenderResult',
      securityBoundaries: ['no-network'],
      license: 'internal',
    }).success).toBe(true);
    expect(SkillManifestSchema.safeParse({
      version: CONTRACT_VERSION,
      id: 'BAD',
      name: 'invalid',
      description: 'invalid skill',
      skillVersion: '1.0.0',
      inputSchema: 'RenderRequest',
      outputSchema: 'RenderResult',
      securityBoundaries: [],
      license: 'internal',
    }).success).toBe(false);
  });

  it('requires NOT_RELEASED on result, evidence, and quality records', () => {
    expect(QualityReportSchema.safeParse({
      version: CONTRACT_VERSION,
      ok: true,
      checks: [],
      releaseIntent: 'NOT_RELEASED',
    }).success).toBe(true);
    expect(RenderEvidenceSchema.safeParse({
      version: CONTRACT_VERSION,
      requestId: 'request-1',
      startedAt: '2026-12-16T00:00:00.000Z',
      releaseIntent: 'NOT_RELEASED',
    }).success).toBe(true);
    expect(RenderResultSchema.safeParse({
      version: CONTRACT_VERSION,
      requestId: 'request-1',
      ok: false,
      releaseIntent: 'RELEASED',
    }).success).toBe(false);
  });

  it('ships generated JSON Schemas for every versioned TypeScript contract', () => {
    const contracts = [
      ['AssetManifest', AssetManifestSchema],
      ['Composition', CompositionSchema],
      ['QualityReport', QualityReportSchema],
      ['RenderError', RenderErrorSchema],
      ['RenderEvidence', RenderEvidenceSchema],
      ['RenderRequest', RenderRequestSchema],
      ['RenderResult', RenderResultSchema],
      ['ResourceBudget', ResourceBudgetSchema],
      ['RuntimeManifest', RuntimeManifestSchema],
      ['Scene', SceneSchema],
      ['SkillManifest', SkillManifestSchema],
      ['Timeline', TimelineSchema],
    ] as const;

    for (const [name, contract] of contracts) {
      const actual = JSON.parse(readFileSync(new URL(`${name}.schema.json`, schemasDirectory), 'utf8'));
      expect(actual).toEqual({
        $id: `urn:ugc-os:hyperframes:${CONTRACT_VERSION}:${name}`,
        ...z.toJSONSchema(contract),
      });
    }

    const index = JSON.parse(readFileSync(new URL('index.json', schemasDirectory), 'utf8'));
    expect(index).toEqual({
      version: CONTRACT_VERSION,
      jsonSchemaDraft: '2020-12',
      contracts: contracts.map(([name]) => `${name}.schema.json`),
    });
  });
});
