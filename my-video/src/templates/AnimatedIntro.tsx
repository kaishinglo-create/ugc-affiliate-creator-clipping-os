import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export type AnimatedIntroProps = { brandName?: string; tagline?: string };
export const AnimatedIntro: React.FC<AnimatedIntroProps> = ({ brandName = 'UGC OS', tagline = 'Create. Scale. Dominate.' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 } });
  const tagOpacity = interpolate(frame, [20, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#060813', color: '#FFFFFF', fontFamily: 'Inter, Arial, sans-serif', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 110, fontWeight: 800, color: '#9164FA', transform: `scale(${s})` }}>{brandName}</div>
        <div style={{ fontSize: 40, marginTop: 24, color: '#C084FC', opacity: tagOpacity }}>{tagline}</div>
      </div>
    </AbsoluteFill>
  );
};
