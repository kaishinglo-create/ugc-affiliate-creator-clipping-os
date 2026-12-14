import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type TikTokProductShortProps = { hook?: string; productName?: string; cta?: string };
export const TikTokProductShort: React.FC<TikTokProductShortProps> = ({ hook='', productName='', cta='' }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const pad=Math.round(80*scale); const y=interpolate(frame,[0,18],[50,0],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,justifyContent:'center',alignItems:'center',padding:pad}}>
    <div style={{textAlign:'center',transform:`translateY(${y}px)`}}>
      <div style={{fontSize:Math.round(30*scale),color:TOKENS.light,marginBottom:20}}>TIKTOK SHORT</div>
      <div style={{fontSize:Math.round(64*scale),fontWeight:800,lineHeight:1.2,marginBottom:30}}>{hook}</div>
      <div style={{fontSize:Math.round(42*scale),color:TOKENS.accent,marginBottom:30}}>{productName}</div>
      <div style={{display:'inline-block',background:TOKENS.primary,padding:'18px 36px',borderRadius:14,fontSize:Math.round(32*scale),fontWeight:700}}>{cta}</div>
    </div>
  </AbsoluteFill>;
};
