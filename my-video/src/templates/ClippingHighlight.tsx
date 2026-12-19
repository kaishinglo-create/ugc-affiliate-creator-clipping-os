import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type ClippingHighlightProps = { hook?: string; caption?: string };
export const ClippingHighlight: React.FC<ClippingHighlightProps> = ({ hook='Big moment', caption='Highlight caption goes here' }) => {
  const frame=useCurrentFrame(); const o=interpolate(frame,[0,12],[0,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT}}>
    <div style={{position:'absolute',top:70,left:70,background:TOKENS.primary,padding:'14px 24px',borderRadius:10,fontSize:30,fontWeight:700,opacity:o}}>{hook}</div>
    <div style={{position:'absolute',bottom:90,left:0,right:0,textAlign:'center'}}><div style={{display:'inline-block',background:'rgba(6,8,19,0.8)',padding:'18px 30px',borderRadius:12,fontSize:42,fontWeight:700}}>{caption}</div></div>
  </AbsoluteFill>;
};
