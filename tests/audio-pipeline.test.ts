import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasAudioStream, muxAudio } from '../src/audio-mux.js';

describe('audio pipeline', () => {
  it('muxes a local test voice into an MP4 and verifies AAC', () => {
    const video = process.env.AUDIO_TEST_VIDEO || '';
    if (!video || !existsSync(video)) { console.log('AUDIO_TEST_VIDEO not set; skipping runtime mux'); return; }
    const out = '/tmp/ugc-media/audio-test/muxed.mp4';
    expect(muxAudio(video, 'my-video/public/assets/test-voice.aac', out)).toBe(true);
    expect(hasAudioStream(out)).toBe(true);
  });
  it('fails closed when audio is missing', () => {
    expect(hasAudioStream('my-video/public/assets/test-product.png')).toBe(false);
  });
});
