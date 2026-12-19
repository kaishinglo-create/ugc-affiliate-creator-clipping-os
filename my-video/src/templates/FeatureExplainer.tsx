import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type FeatureExplainerProps = { featureName?: string; benefits?: string[]; cta?: string };
export const FeatureExplainer: React.FC<FeatureExplainerProps> = ({ featureName='Smart Automation', benefits=['Save time','Reduce errors','Scale faster'], cta='Learn more' }) => {
  const frame=useCurrentFrame();
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:90}}>
    <div style={{fontSize:28,color:TOKENS.light,marginBottom:12}}>FEATURE EXPLAINER</div>
    <div style={{fontSize:72,fontWeight:800,marginBottom:40}}>{featureName}</div>
    {benefits.map((b,i)=>{const x=interpolate(frame,[10+i*10,30+i*10],[-30,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); const o=interpolate(frame,[10+i*10,30+i*10],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); return <div key={i} style={{fontSize:38,marginBottom:20,opacity:o,transform:`translateX(${x}px)`}}>→ {b}</div>;})}
    <div style={{marginTop:40,display:'inline-block',background:TOKENS.primary,padding:'16px 34px',borderRadius:12,fontSize:30,fontWeight:700}}>{cta}</div>
  </AbsoluteFill>;
};
