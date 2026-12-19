import { describe, it, expect } from 'vitest';
import { buildRemotionRenderPlan, remotionRenderPayload, workspaceMediaPathSafe, RENDER_PROFILES } from '../src/remotion-render.js';

describe('remotion-render payload/schema', () => {
  it('accepts a valid minimal payload and applies defaults', () => {
    const parsed = remotionRenderPayload.parse({
      compositionId: 'UgcOsTrailer',
      outputName: 'ugc-os-trailer',
    });
    expect(parsed.project).toBe('my-video');
    expect(parsed.profile).toBe('DRAFT');
    expect(parsed.inputProps).toEqual({});
    expect(parsed.timeoutMs).toBe(900_000);
  });

  it('rejects unsafe composition/output names', () => {
    expect(() => remotionRenderPayload.parse({ compositionId: '../evil', outputName: 'ok' })).toThrow();
    expect(() => remotionRenderPayload.parse({ compositionId: 'Ok', outputName: '../../x' })).toThrow();
  });

  it('builds a deterministic render plan', () => {
    const plan = buildRemotionRenderPlan(remotionRenderPayload.parse({
      compositionId: 'UgcOsTrailer',
      outputName: 'ugc-os-trailer',
      profile: 'PRODUCTION',
    }));
    expect(plan.outputFile).toBe('ugc-os-trailer.mp4');
    expect(plan.outputPath).toBe('ugc-os-trailer.mp4');
    expect(plan.profile).toEqual(RENDER_PROFILES.PRODUCTION);
    expect(plan.codec).toBe('h264');
  });

  it('validates output names for workspace safety', () => {
    expect(workspaceMediaPathSafe('good_name-1')).toBe('good_name-1.mp4');
    expect(() => workspaceMediaPathSafe('../bad')).toThrow();
  });
});
