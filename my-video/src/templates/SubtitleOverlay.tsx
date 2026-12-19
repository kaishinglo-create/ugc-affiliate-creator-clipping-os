import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type SubtitleOverlayProps = { caption?: string };
export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({ caption='' }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const o=interpolate(frame,[0,10],[0,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:'transparent',color:TOKENS.text,fontFamily:FONT,justifyContent:'flex-end',alignItems:'center',paddingBottom:Math.round(120*scale)}}>
    <div style={{opacity:o,background:'rgba(6,8,19,0.78)',padding:'18px 30px',borderRadius:12,fontSize:Math.round(44*scale),fontWeight:700,textAlign:'center',maxWidth:1400}}>{caption}</div>
  </AbsoluteFill>;
};
