import { describe, expect, it } from 'vitest';
import { agnesTaskToRemotionPayload, clipForgeToRemotionPayload, remotionJobToMediaAssetCandidate } from '../src/remotion-adapters.js';

describe('remotion adapters', () => {
  it('maps ClipForge request to remotion payload with template defaults', () => {
    const p = clipForgeToRemotionPayload({ templateId: 'cta-video', outputName: 'my-cta', inputProps: { headline: 'Hi' } });
    expect(p.compositionId).toBe('CtaVideo');
    expect(p.outputName).toBe('my-cta');
    expect(p.project).toBe('my-video');
    expect((p.inputProps as any).headline).toBe('Hi');
    expect((p.inputProps as any).brand).toBe('UGC OS'); // default merged
  });

  it('rejects unknown template', () => {
    expect(() => clipForgeToRemotionPayload({ templateId: 'nope', outputName: 'x' })).toThrow(/TEMPLATE_NOT_FOUND/);
  });

  it('maps Agnes task to deterministic idempotent remotion payload', () => {
    const p = agnesTaskToRemotionPayload({ taskId: 'task/123 ABC', templateId: 'animated-intro' });
    expect(p.compositionId).toBe('AnimatedIntro');
    expect(p.idempotencyKey).toBe('agnes-remotion:task123ABC:animated-intro');
    expect(p.outputName).toContain('agnes-task123ABC');
  });

  it('rejects invalid Agnes task id', () => {
    expect(() => agnesTaskToRemotionPayload({ taskId: '///', templateId: 'animated-intro' })).toThrow(/INVALID_TASK_ID/);
  });

  it('maps succeeded remotion job to media asset candidate', () => {
    const c = remotionJobToMediaAssetCandidate({
      id: 'job1',
      status: 'SUCCEEDED',
      payload: { outputName: 'demo' },
      result: { outputPath: '/tmp/demo.mp4', durationSeconds: 12.3 },
    });
    expect(c).not.toBeNull();
    expect(c?.filePath).toBe('/tmp/demo.mp4');
    expect(c?.fileName).toBe('demo.mp4');
    expect(c?.mimeType).toBe('video/mp4');
    expect(c?.durationSeconds).toBe(12.3);
  });

  it('returns null for non-succeeded or missing output', () => {
    expect(remotionJobToMediaAssetCandidate({ id: 'j', status: 'FAILED', result: { outputPath: '/x.mp4' } })).toBeNull();
    expect(remotionJobToMediaAssetCandidate({ id: 'j', status: 'SUCCEEDED', result: {} })).toBeNull();
  });
});
