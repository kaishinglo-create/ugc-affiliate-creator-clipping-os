import { describe, expect, it } from 'vitest';
import { agnesForm, AGNES_FREE_MODEL } from '../src/video/agnes.js';
describe('Agnes free preset', () => {
  it('uses the documented free single-shot preset and portrait dimensions', () => {
    const form = agnesForm('Product demo');
    expect(AGNES_FREE_MODEL).toBe('agnes-video-2.5-flash');
    expect(form.get('video_size')).toBe('720P');
    expect(form.get('video_width')).toBe('720');
    expect(form.get('video_height')).toBe('1280');
    expect(form.get('mode')).toBe('t2v');
  });
  it('rejects invalid input', () => {
    expect(() => agnesForm('')).toThrow();
    expect(() => agnesForm('demo', 60)).toThrow();
  });
});
