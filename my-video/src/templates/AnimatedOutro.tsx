import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type AnimatedOutroProps = { cta?: string; brand?: string; url?: string };
export const AnimatedOutro: React.FC<AnimatedOutroProps> = ({ cta='Follow for more', brand='UGC OS', url='ugc-os.local' }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame,[0,20],[0,1],{extrapolateRight:'clamp'});
  const y = interpolate(frame,[0,20],[40,0],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,justifyContent:'center',alignItems:'center'}}>
    <div style={{opacity:o,transform:`translateY(${y}px)`,textAlign:'center'}}>
      <div style={{fontSize:72,fontWeight:800,color:TOKENS.primary,marginBottom:20}}>{brand}</div>
      <div style={{fontSize:44,marginBottom:28}}>{cta}</div>
      <div style={{fontSize:28,color:TOKENS.light}}>{url}</div>
    </div>
  </AbsoluteFill>;
};
