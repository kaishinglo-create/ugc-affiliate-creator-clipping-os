import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

export type CtaVideoProps = { headline?: string; cta?: string; brand?: string };
export const CtaVideo: React.FC<CtaVideoProps> = ({ headline = 'Ready to scale your UGC?', cta = 'Start now', brand = 'UGC OS' }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const y = interpolate(frame, [0, 20], [30, 0], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#060813', color: '#FFFFFF', fontFamily: 'Inter, Arial, sans-serif', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ opacity, transform: `translateY(${y}px)`, textAlign: 'center', padding: 80 }}>
        <div style={{ color: '#C084FC', fontSize: 28, marginBottom: 24 }}>{brand}</div>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1, marginBottom: 40 }}>{headline}</div>
        <div style={{ display: 'inline-block', background: '#9164FA', padding: '20px 44px', borderRadius: 16, fontSize: 36, fontWeight: 700 }}>{cta}</div>
      </div>
    </AbsoluteFill>
  );
};
