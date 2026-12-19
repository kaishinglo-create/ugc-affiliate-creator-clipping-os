/**
 * SMART-SETUP-IMPLEMENTATION-001 / MECE-Zelle D — reine Unit-Tests (keine DB).
 * Importiert ausschliesslich den reinen Katalog (../src/smart-setup/catalog.js)
 * und fuer probeTool('__unknown__') die Discovery-Allowlist (ohne Binary-Exec).
 */
import { describe, expect, it } from 'vitest';
import {
  OWNER_DECISIONS,
  SETUP_PHASES,
  SMART_SETUP_VIEWS,
  TOOL_CATALOG,
  deriveStatus,
  recommendHardwareProfile,
  sanitizeProgress,
  type ToolCatalogEntry,
} from '../src/smart-setup/catalog.js';
import { probeTool } from '../src/smart-setup/discovery.js';

const EXPECTED_TOOL_IDS = [
  'remotion',
  'hyperframes',
  'agnes',
  'clipforge',
  'opusclip',
  'klap',
  'yaps',
  'clippingmini',
  'higgsfield',
  'ffmpeg',
  'ffprobe',
  'whisper',
  'comfyui',
  'voice-tts',
  'kdp-layout-export',
  'ollama',
  'opencode',
  'chromium',
  'playwright',
  'browser-gateway',
  'mcp-connectors',
  'api-anything',
  'rea',
  'firecrawl',
  'fastify-app',
  'prisma-postgres',
  'nodejs-runtime',
  'python-runtime',
  'docker',
  'github',
  'vercel',
  'neon',
  'render',
  'netlify',
  'git',
  'publishing-engine',
  'financial-runtime',
] as const;

const EXPECTED_CATEGORIES = [
  'videoproduktion',
  'medienverarbeitung',
  'ki-agenten',
  'browser-mcp',
  'infrastruktur',
  'publishing',
  'financial',
] as const;

const VALID_FREE_ONLY = new Set(['free', 'paid', 'unknown-cost', 'mixed']);
const FORBIDDEN_DERIVED = new Set(['VERIFIED_SMOKE', 'VERIFIED_RUNTIME', 'PRODUCTION_APPROVED']);

function entryById(id: string): ToolCatalogEntry {
  const found = TOOL_CATALOG.find((e) => e.id === id);
  if (!found) throw new Error(`catalog entry missing: ${id}`);
  return found;
}

function errorCode(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    const e = err as { code?: unknown; message?: unknown };
    if (typeof e.code === 'string' && e.code.length > 0) return e.code;
    if (typeof e.message === 'string') return e.message;
    throw err;
  }
  throw new Error('expected sanitizeProgress to throw, but it returned');
}

describe('TOOL_CATALOG shape', () => {
  it('has at least 34 entries', () => {
    expect(TOOL_CATALOG.length).toBeGreaterThanOrEqual(34);
  });

  it('has unique IDs', () => {
    const ids = TOOL_CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('contains every mandatory ID from catalog.ts', () => {
    const ids = new Set(TOOL_CATALOG.map((e) => e.id));
    for (const id of EXPECTED_TOOL_IDS) {
      expect(ids.has(id), `missing catalog id ${id}`).toBe(true);
    }
  });

  it('represents every required category', () => {
    const present = new Set(TOOL_CATALOG.map((e) => e.category));
    for (const cat of EXPECTED_CATEGORIES) {
      expect(present.has(cat), `missing category ${cat}`).toBe(true);
    }
  });

  it('every entry has non-empty description and evidence, and blocker is non-empty string or null', () => {
    for (const entry of TOOL_CATALOG) {
      expect(typeof entry.description, `${entry.id}.description`).toBe('string');
      expect(entry.description.trim().length, `${entry.id}.description non-empty`).toBeGreaterThan(0);
      expect(typeof entry.evidence, `${entry.id}.evidence`).toBe('string');
      expect(entry.evidence.trim().length, `${entry.id}.evidence non-empty`).toBeGreaterThan(0);
      expect(
        entry.blocker === null || (typeof entry.blocker === 'string' && entry.blocker.trim().length > 0),
        `${entry.id}.blocker must be null or non-empty string`,
      ).toBe(true);
    }
  });

  it('every entry has a valid freeOnly value', () => {
    for (const entry of TOOL_CATALOG) {
      expect(VALID_FREE_ONLY.has(entry.freeOnly), `${entry.id}.freeOnly=${entry.freeOnly}`).toBe(true);
    }
  });
});

describe('deriveStatus precedence', () => {
  const base = entryById('remotion');

  it('paid -> FREE_ONLY_BLOCKED (first, even stop-gated / external-saas)', () => {
    const paid = { ...base, freeOnly: 'paid' as const, stopGated: true, runtimeKind: 'external-saas' as const };
    expect(deriveStatus(paid, { installed: true, version: 'x' }, { stopActive: true })).toBe('FREE_ONLY_BLOCKED');
  });

  it('unknown-cost -> FREE_ONLY_BLOCKED (first)', () => {
    const unknown = { ...base, freeOnly: 'unknown-cost' as const, stopGated: true, runtimeKind: 'external-saas' as const };
    expect(deriveStatus(unknown, null, { stopActive: true })).toBe('FREE_ONLY_BLOCKED');
  });

  it('stopGated + stopActive -> STOP_BLOCKED (before external-saas)', () => {
    const gated = { ...base, freeOnly: 'free' as const, stopGated: true, runtimeKind: 'external-saas' as const };
    expect(deriveStatus(gated, { installed: true, version: 'x' }, { stopActive: true })).toBe('STOP_BLOCKED');
  });

  it('external-saas -> EXTERNAL_BLOCKED when not free-blocked / not stop-blocked', () => {
    const ext = { ...base, freeOnly: 'free' as const, stopGated: false, runtimeKind: 'external-saas' as const };
    expect(deriveStatus(ext, { installed: true, version: 'x' }, { stopActive: false })).toBe('EXTERNAL_BLOCKED');
    expect(deriveStatus(ext, null, { stopActive: null })).toBe('EXTERNAL_BLOCKED');
  });

  it('!source && !adapter && !installed -> NOT_DETECTED', () => {
    const undetected = {
      ...base,
      freeOnly: 'free' as const,
      runtimeKind: 'internal' as const,
      sourceInCanonical: false,
      adapterInCanonical: false,
    };
    expect(deriveStatus(undetected, null, { stopActive: false })).toBe('NOT_DETECTED');
    expect(deriveStatus(undetected, { installed: false, version: null }, { stopActive: false })).toBe('NOT_DETECTED');
    expect(deriveStatus(undetected, { installed: null, version: null }, { stopActive: false })).toBe('NOT_DETECTED');
  });

  it('source && !adapter -> ADAPTER_MISSING', () => {
    const missing = {
      ...base,
      freeOnly: 'free' as const,
      runtimeKind: 'internal' as const,
      sourceInCanonical: true,
      adapterInCanonical: false,
    };
    expect(deriveStatus(missing, null, { stopActive: false })).toBe('ADAPTER_MISSING');
  });

  it('local-binary + installed:false -> NOT_INSTALLED', () => {
    const localBin = {
      ...base,
      freeOnly: 'free' as const,
      runtimeKind: 'local-binary' as const,
      sourceInCanonical: true,
      adapterInCanonical: true,
    };
    expect(deriveStatus(localBin, { installed: false, version: null }, { stopActive: false })).toBe('NOT_INSTALLED');
  });

  it('probe installed:true -> DISCOVERED', () => {
    const discovered = {
      ...base,
      freeOnly: 'free' as const,
      runtimeKind: 'internal' as const,
      sourceInCanonical: true,
      adapterInCanonical: true,
    };
    expect(deriveStatus(discovered, { installed: true, version: '1.0' }, { stopActive: false })).toBe('DISCOVERED');
  });

  it('adapter + backend committed (no probe hit) -> CONFIGURED_UNVERIFIED', () => {
    const configured = {
      ...base,
      freeOnly: 'free' as const,
      runtimeKind: 'internal' as const,
      sourceInCanonical: true,
      adapterInCanonical: true,
      backendCommitted: true,
    };
    expect(deriveStatus(configured, null, { stopActive: false })).toBe('CONFIGURED_UNVERIFIED');
  });

  it('ALL catalog entries x 3 probe variants x 2 stop variants never yield VERIFIED_*/PRODUCTION_APPROVED', () => {
    const probes = [
      null,
      { installed: true, version: 'probe-version' },
      { installed: false, version: null },
    ] as const;
    const stopVariants = [{ stopActive: true }, { stopActive: false }] as const;
    let checked = 0;
    for (const entry of TOOL_CATALOG) {
      for (const probe of probes) {
        for (const ctx of stopVariants) {
          const status = deriveStatus(entry, probe, ctx);
          expect(FORBIDDEN_DERIVED.has(status), `${entry.id} -> ${status} (forbidden from deriveStatus)`).toBe(false);
          checked += 1;
        }
      }
    }
    expect(checked).toBe(TOOL_CATALOG.length * 3 * 2);
  });
});

describe('probeTool unknown id (no binary execution)', () => {
  it("probeTool('__unknown__') -> UNKNOWN_PROBE without execution", async () => {
    const result = await probeTool('__unknown__');
    expect(result.probeId).toBe('__unknown__');
    expect(result.installed).toBeNull();
    expect(result.version).toBeNull();
    expect(result.error).toBe('UNKNOWN_PROBE');
  });
});

describe('OWNER_DECISIONS', () => {
  it('is exactly O1..O9 in order, all OPEN, approvalEffect none', () => {
    expect(OWNER_DECISIONS.map((d) => d.id)).toEqual(['O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O7', 'O8', 'O9']);
    for (const decision of OWNER_DECISIONS) {
      expect(decision.status).toBe('OPEN');
      expect(decision.approvalEffect).toBe('none');
    }
  });
});

describe('SETUP_PHASES', () => {
  it('is TRM-01..TRM-08 in order and dependsOn only references earlier phases', () => {
    expect(SETUP_PHASES.map((p) => p.id)).toEqual([
      'TRM-01',
      'TRM-02',
      'TRM-03',
      'TRM-04',
      'TRM-05',
      'TRM-06',
      'TRM-07',
      'TRM-08',
    ]);
    const seen = new Set<string>();
    for (const phase of SETUP_PHASES) {
      for (const dep of phase.dependsOn) {
        expect(seen.has(dep), `${phase.id} depends on ${dep} which is not an earlier phase`).toBe(true);
      }
      seen.add(phase.id);
    }
  });
});

describe('recommendHardwareProfile', () => {
  it('small hardware (2 cores / 4096 MB) -> chromebook', () => {
    expect(recommendHardwareProfile({ platform: 'linux', cpuCount: 2, totalMemMb: 4096 })).toBe('chromebook');
  });

  it('8 cores / 16384 MB linux -> production-pc', () => {
    expect(recommendHardwareProfile({ platform: 'linux', cpuCount: 8, totalMemMb: 16384 })).toBe('production-pc');
  });

  it('darwin 10 cores / 32768 MB -> mac-studio', () => {
    expect(recommendHardwareProfile({ platform: 'darwin', cpuCount: 10, totalMemMb: 32768 })).toBe('mac-studio');
  });

  it('4 cores / 8192 MB -> mini-pc', () => {
    expect(recommendHardwareProfile({ platform: 'linux', cpuCount: 4, totalMemMb: 8192 })).toBe('mini-pc');
  });

  it('hybrid only with confirmedFreeServices:true, and only as fallback for weak hardware (actual catalog.ts behaviour)', () => {
    // Weak HW without confirmation -> chromebook, not hybrid.
    expect(recommendHardwareProfile({ platform: 'linux', cpuCount: 2, totalMemMb: 4096 })).toBe('chromebook');
    expect(
      recommendHardwareProfile({ platform: 'linux', cpuCount: 2, totalMemMb: 4096 }, { confirmedFreeServices: false }),
    ).toBe('chromebook');
    // Weak HW with confirmation -> hybrid (replaces only the chromebook fallback).
    expect(
      recommendHardwareProfile({ platform: 'linux', cpuCount: 2, totalMemMb: 4096 }, { confirmedFreeServices: true }),
    ).toBe('hybrid');
    // Strong HW keeps its stronger profile even with confirmation (documented actual behaviour in catalog.ts).
    expect(
      recommendHardwareProfile({ platform: 'linux', cpuCount: 8, totalMemMb: 16384 }, { confirmedFreeServices: true }),
    ).toBe('production-pc');
    expect(
      recommendHardwareProfile({ platform: 'darwin', cpuCount: 10, totalMemMb: 32768 }, { confirmedFreeServices: true }),
    ).toBe('mac-studio');
    expect(
      recommendHardwareProfile({ platform: 'linux', cpuCount: 4, totalMemMb: 8192 }, { confirmedFreeServices: true }),
    ).toBe('mini-pc');
  });
});

describe('sanitizeProgress', () => {
  it('accepts a valid progress object and normalises version to 2', () => {
    const out = sanitizeProgress({
      version: 2,
      currentStep: 'owner-profile',
      businessAreas: ['clipping'],
      selectedToolIds: ['remotion'],
      hardwareProfileId: 'mini-pc',
      ownerProfile: { displayName: 'Smart Test', goals: 'Clipping lernen' },
      decisionNotes: { O1: 'ok' },
    });
    expect(out.version).toBe(2);
    expect(out.currentStep).toBe('owner-profile');
    expect(out.businessAreas).toEqual(['clipping']);
    expect(out.selectedToolIds).toEqual(['remotion']);
    expect(out.hardwareProfileId).toBe('mini-pc');
    expect(out.ownerProfile).toEqual({ displayName: 'Smart Test', goals: 'Clipping lernen' });
    expect(out.decisionNotes).toEqual({ O1: 'ok' });
  });

  it("{apiKey:'x'} -> SECRET_FIELD_REJECTED", () => {
    expect(errorCode(() => sanitizeProgress({ apiKey: 'x' }))).toBe('SECRET_FIELD_REJECTED');
  });

  it('{unknown:1} -> UNKNOWN_FIELD_REJECTED', () => {
    expect(errorCode(() => sanitizeProgress({ unknown: 1 }))).toBe('UNKNOWN_FIELD_REJECTED');
  });

  it("{decisionNotes:{O1:'ok',XX:'no'}} -> UNKNOWN_FIELD_REJECTED (foreign decision key)", () => {
    expect(errorCode(() => sanitizeProgress({ decisionNotes: { O1: 'ok', XX: 'no' } }))).toBe(
      'UNKNOWN_FIELD_REJECTED',
    );
  });

  it('rejects other foreign decisionNotes keys', () => {
    expect(errorCode(() => sanitizeProgress({ decisionNotes: { ZZ: 'x' } }))).toBe('UNKNOWN_FIELD_REJECTED');
  });

  it("{ownerProfile:{password:'x'}} -> SECRET_FIELD_REJECTED", () => {
    expect(errorCode(() => sanitizeProgress({ ownerProfile: { password: 'x' } }))).toBe('SECRET_FIELD_REJECTED');
  });

  it("{currentStep:'bogus'} -> INVALID_PROGRESS", () => {
    expect(errorCode(() => sanitizeProgress({ currentStep: 'bogus' }))).toBe('INVALID_PROGRESS');
  });
});

describe('SMART_SETUP_VIEWS', () => {
  it('is exactly the 11 view IDs in order', () => {
    expect(SMART_SETUP_VIEWS.length).toBe(11);
    expect([...SMART_SETUP_VIEWS]).toEqual([
      'welcome',
      'system-hardware',
      'owner-profile',
      'business-areas',
      'accounts-apis',
      'production-tools',
      'browser-mcp',
      'agents-skills',
      'security-check',
      'setup-center',
      'assistant',
    ]);
  });
});
