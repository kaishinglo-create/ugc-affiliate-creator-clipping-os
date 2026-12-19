import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';

export type ShowcaseVariant = 'A' | 'B' | 'C';
export type UgcOsProductShowcaseProps = {
  variant?: ShowcaseVariant;
  voiceFile?: string;
};

const HOOKS: Record<ShowcaseVariant, string> = {
  A: 'Was wäre, wenn deine KI dein eigenes Medienteam wäre?',
  B: 'Wie viel Zeit verlierst du bei der Content-Produktion?',
  C: 'Von der Produktidee bis zum fertigen Video.',
};

const SCENES = [
  { from: 0, to: 90, text: HOOKS.A, caption: 'Was wäre, wenn deine KI dein eigenes Medienteam wäre?', image: 'assets/showcase/owner-cockpit.png' },
  { from: 90, to: 210, text: 'Recherche, Skripte und Videoproduktion kosten Zeit.', caption: 'Recherche, Skripte und Videoproduktion kosten Zeit.', image: 'assets/showcase/agents.png' },
  { from: 210, to: 360, text: 'UGC OS bringt deine Content-Prozesse zusammen.', caption: 'UGC OS bringt deine Content-Prozesse zusammen.', image: 'assets/showcase/business.png' },
  { from: 360, to: 510, text: 'Plane deine digitalen Mitarbeiter und Workflows.', caption: 'Plane deine digitalen Mitarbeiter und Workflows.', image: 'assets/showcase/workflow.png' },
  { from: 510, to: 660, text: 'Erstelle individuelle Videovarianten.', caption: 'Erstelle individuelle Videovarianten.', image: 'assets/showcase/content-production.png' },
  { from: 660, to: 780, text: 'Behalte Kosten und Einnahmen im Blick.', caption: 'Behalte Kosten und Einnahmen im Blick.', image: 'assets/showcase/financial.png' },
  { from: 780, to: 900, text: 'UGC OS – deine Content-Zentrale.', caption: 'UGC OS – deine Content-Zentrale.', image: 'assets/showcase/owner-cockpit.png' },
];

export const UgcOsProductShowcase: React.FC<UgcOsProductShowcaseProps> = ({ variant = 'A', voiceFile = '' }) => {
  const frame = useCurrentFrame();
  const scale = useLayoutScale();
  const pad = Math.round(60 * scale);
  const scene = SCENES.find((s) => frame >= s.from && frame < s.to) ?? SCENES[SCENES.length - 1];
  const localFrame = frame - scene.from;
  const fade = interpolate(localFrame, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const text = scene.from === 0 ? HOOKS[variant] : scene.text;
  const caption = scene.from === 0 ? HOOKS[variant] : scene.caption;

  return <AbsoluteFill style={{ backgroundColor: '#060813', color: TOKENS.text, fontFamily: FONT }}>
    {voiceFile ? <Audio src={staticFile(voiceFile)} /> : null}
    <AbsoluteFill style={{ padding: pad, justifyContent: 'space-between' }}>
      <div style={{ opacity: fade }}>
        <div style={{ fontSize: Math.round(22 * scale), color: TOKENS.light, letterSpacing: 2 }}>UGC OS · PRODUCT SHOWCASE</div>
        <div style={{ fontSize: Math.round(52 * scale), fontWeight: 800, lineHeight: 1.18, marginTop: Math.round(24 * scale), maxWidth: Math.round(360 * scale) }}>{text}</div>
      </div>
      <Img src={staticFile(scene.image)} style={{ width: Math.round(360 * scale), height: Math.round(300 * scale), objectFit: 'cover', borderRadius: Math.round(16 * scale), border: `${Math.max(1, Math.round(2 * scale))}px solid ${TOKENS.primary}`, opacity: fade }} />
      <div style={{ opacity: fade, background: 'rgba(6,8,19,0.86)', borderRadius: Math.round(12 * scale), padding: Math.round(16 * scale), fontSize: Math.round(26 * scale), textAlign: 'center', marginBottom: Math.round(32 * scale) }}>{caption}</div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
