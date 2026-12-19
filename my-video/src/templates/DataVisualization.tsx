import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type DataVisualizationProps = { title?: string; metrics?: {label:string;value:number}[] };
export const DataVisualization: React.FC<DataVisualizationProps> = ({ title='Performance Overview', metrics=[{label:'Views',value:72},{label:'Clicks',value:45},{label:'Sales',value:28}] }) => {
  const frame=useCurrentFrame();
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:90}}>
    <div style={{fontSize:60,fontWeight:800,marginBottom:50}}>{title}</div>
    {metrics.map((m,i)=>{const w=interpolate(frame,[10+i*8,50+i*8],[0,m.value],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); return <div key={i} style={{marginBottom:28}}>
      <div style={{fontSize:28,marginBottom:8}}>{m.label} <span style={{color:TOKENS.light}}>({m.value})</span></div>
      <div style={{background:TOKENS.card,borderRadius:12,height:28,overflow:'hidden'}}><div style={{width:`${w}%`,height:'100%',background:TOKENS.primary}}/></div>
    </div>;})}
    <div style={{position:'absolute',bottom:40,left:90,fontSize:20,color:TOKENS.light}}>Example values / illustrative only</div>
  </AbsoluteFill>;
};
