import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';

export type ShowcaseVariant = 'A' | 'B' | 'C';
export type UgcOsProductShowcaseProps = { variant?: ShowcaseVariant; highlights?: string[]; voiceFile?: string };

const HOOKS: Record<ShowcaseVariant, string> = {
  A: 'Was wäre, wenn deine KI dein eigenes Medienteam wäre?',
  B: 'Wie viel Zeit verlierst du bei der Content-Produktion?',
  C: 'Von der Produktidee bis zum fertigen Video.',
};

const SCENES = [
  { from: 0, to: 90, text: HOOKS.A, image: 'assets/showcase/owner-cockpit.png', chip: 'OWNER COCKPIT' },
  { from: 90, to: 210, text: 'Recherche, Skripte und Videoproduktion kosten Zeit.', image: 'assets/showcase/agents.png', chip: 'AGENTEN' },
  { from: 210, to: 360, text: 'UGC OS bringt deine Content-Prozesse zusammen.', image: 'assets/showcase/business.png', chip: 'WORKFLOWS' },
  { from: 360, to: 510, text: 'Plane deine digitalen Mitarbeiter und Workflows.', image: 'assets/showcase/workflow.png', chip: 'AUTOMATION' },
  { from: 510, to: 660, text: 'Erstelle individuelle Videovarianten.', image: 'assets/showcase/content-production.png', chip: 'VIDEO-PRODUKTION' },
  { from: 660, to: 780, text: 'Behalte Kosten und Einnahmen im Blick.', image: 'assets/showcase/financial.png', chip: 'FINANZEN' },
  { from: 780, to: 900, text: 'UGC OS – deine Content-Zentrale.', image: 'assets/showcase/owner-cockpit.png', chip: 'JETZT TESTEN' },
];

export const UgcOsProductShowcase: React.FC<UgcOsProductShowcaseProps> = ({ variant = 'A', highlights = [], voiceFile = '' }) => {
  const frame = useCurrentFrame();
  const scale = useLayoutScale();
  const pad = Math.round(72 * scale);
  const scene = SCENES.find((s) => frame >= s.from && frame < s.to) ?? SCENES[SCENES.length - 1];
  const local = frame - scene.from;
  const fade = interpolate(local, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const push = interpolate(local, [0, 18], [14, 0], { extrapolateRight: 'clamp' });
  const headline = scene.from === 0 ? HOOKS[variant] : scene.text;
  const bullets = (highlights.length ? highlights : [scene.chip]).slice(0, 3);
  return <AbsoluteFill style={{ backgroundColor: '#070514', color: TOKENS.text, fontFamily: FONT }}>
    {voiceFile ? <Audio src={staticFile(voiceFile)} /> : null}
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 20% 10%, rgba(145,100,250,0.22), transparent 55%)' }} />
    <AbsoluteFill style={{ padding: pad, justifyContent: 'space-between' }}>
      <div style={{ opacity: fade, transform: `translateY(${push * scale}px)` }}>
        <div style={{ fontSize: Math.round(26 * scale), color: TOKENS.light, letterSpacing: 3, fontWeight: 700 }}>UGC OS · SHOWCASE</div>
        <div style={{ fontSize: Math.round(64 * scale), fontWeight: 800, lineHeight: 1.12, marginTop: Math.round(22 * scale), maxWidth: Math.round(940 * scale), textShadow: '0 4px 24px rgba(0,0,0,0.6)' }}>{headline}</div>
        <div style={{ display: 'flex', gap: Math.round(14 * scale), marginTop: Math.round(18 * scale), flexWrap: 'wrap' }}>
          {bullets.map((b, i) => <div key={i} style={{ fontSize: Math.round(24 * scale), background: 'rgba(145,100,250,0.18)', border: `${Math.max(1, Math.round(2 * scale))}px solid ${TOKENS.primary}`, borderRadius: Math.round(999 * scale), padding: `${Math.round(8 * scale)}px ${Math.round(20 * scale)}px` }}>{b}</div>)}
        </div>
      </div>
      <Img src={staticFile(scene.image)} style={{ width: Math.round(936 * scale), height: Math.round(760 * scale), objectFit: 'cover', borderRadius: Math.round(24 * scale), border: `${Math.max(2, Math.round(3 * scale))}px solid ${TOKENS.primary}`, boxShadow: '0 18px 60px rgba(0,0,0,0.65)', opacity: fade, transform: `scale(${1 + (1 - fade) * 0.03})` }} />
      <div style={{ opacity: fade, background: 'rgba(7,5,20,0.9)', border: `${Math.max(1, Math.round(2 * scale))}px solid ${TOKENS.accent}`, borderRadius: Math.round(18 * scale), padding: `${Math.round(18 * scale)}px ${Math.round(26 * scale)}px`, fontSize: Math.round(42 * scale), fontWeight: 700, textAlign: 'center', marginBottom: Math.round(28 * scale) }}>{headline}</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
