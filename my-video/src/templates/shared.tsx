import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

/** Scale typography/padding from the 1920x1080 design grid to the active render profile. */
export const useLayoutScale = (): number => {
  const { width, height } = useVideoConfig();
  return height > width
    ? Math.min(width / 1080, height / 1920)
    : Math.min(width / 1920, height / 1080);
};

export const TOKENS = { bg: '#060813', card: '#15182A', primary: '#9164FA', accent: '#A855F7', light: '#C084FC', success: '#34D399', text: '#FFFFFF' };
export const FONT = 'Inter, Arial, sans-serif';

export const Frame: React.FC<{children: React.ReactNode; title?: string; subtitle?: string}> = ({children, title, subtitle}) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: TOKENS.bg, color: TOKENS.text, fontFamily: FONT, padding: 80 }}>
      <div style={{ opacity: o }}>
        {title ? <div style={{ fontSize: 64, fontWeight: 800, color: TOKENS.primary, marginBottom: 16 }}>{title}</div> : null}
        {subtitle ? <div style={{ fontSize: 30, color: TOKENS.light, marginBottom: 32 }}>{subtitle}</div> : null}
        {children}
      </div>
    </AbsoluteFill>
  );
};
