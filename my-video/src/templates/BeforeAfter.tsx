import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type BeforeAfterProps = { beforeLabel?: string; afterLabel?: string; headline?: string };
export const BeforeAfter: React.FC<BeforeAfterProps> = ({ beforeLabel='Before', afterLabel='After', headline='The transformation' }) => {
  const frame=useCurrentFrame(); const split=interpolate(frame,[30,90],[20,80],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT}}>
    <div style={{position:'absolute',top:50,left:0,right:0,textAlign:'center',fontSize:56,fontWeight:800}}>{headline}</div>
    <div style={{position:'absolute',top:160,left:80,right:80,bottom:80,display:'flex',borderRadius:24,overflow:'hidden'}}>
      <div style={{width:`${split}%`,background:'#2a1f3d',display:'flex',justifyContent:'center',alignItems:'center',fontSize:48,fontWeight:700}}>{beforeLabel}</div>
      <div style={{flex:1,background:'#1a2a2a',display:'flex',justifyContent:'center',alignItems:'center',fontSize:48,fontWeight:700,color:TOKENS.success}}>{afterLabel}</div>
    </div>
  </AbsoluteFill>;
};
