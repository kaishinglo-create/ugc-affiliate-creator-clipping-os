import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type ProductComparisonProps = { leftName?: string; rightName?: string; leftPoints?: string[]; rightPoints?: string[] };
export const ProductComparison: React.FC<ProductComparisonProps> = ({ leftName='Option A', rightName='Option B', leftPoints=['Good value'], rightPoints=['Best choice','More features'] }) => {
  const frame=useCurrentFrame(); const o=interpolate(frame,[0,20],[0,1],{extrapolateRight:'clamp'});
  const col=(name:string,pts:string[],color:string)=> <div style={{flex:1,background:TOKENS.card,borderRadius:24,padding:40,border:`2px solid ${color}`}}>
    <div style={{fontSize:44,fontWeight:800,color,marginBottom:24}}>{name}</div>
    {pts.map((p,i)=><div key={i} style={{fontSize:30,marginBottom:14}}>• {p}</div>)}
  </div>;
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:80,opacity:o}}>
    <div style={{fontSize:58,fontWeight:800,marginBottom:40}}>Comparison</div>
    <div style={{display:'flex',gap:30}}>{col(leftName,leftPoints,TOKENS.light)}{col(rightName,rightPoints,TOKENS.primary)}</div>
  </AbsoluteFill>;
};
