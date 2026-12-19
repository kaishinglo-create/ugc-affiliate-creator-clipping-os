import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type FacelessVideoProps = { script?: string; title?: string };
export const FacelessVideo: React.FC<FacelessVideoProps> = ({ title='', script='' }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const pad=Math.round(90*scale); const o=interpolate(frame,[0,20],[0,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:pad,justifyContent:'center'}}>
    <div style={{opacity:o}}>
      <div style={{fontSize:Math.round(28*scale),color:TOKENS.light,marginBottom:16}}>FACELESS VIDEO</div>
      <div style={{fontSize:Math.round(68*scale),fontWeight:800,marginBottom:30}}>{title}</div>
      <div style={{fontSize:Math.round(38*scale),lineHeight:1.5,maxWidth:1200}}>{script}</div>
    </div>
  </AbsoluteFill>;
};
