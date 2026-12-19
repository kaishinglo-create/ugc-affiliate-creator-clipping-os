import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type CampaignRecapProps = { campaignName?: string; metrics?: {label:string;value:string}[] };
export const CampaignRecap: React.FC<CampaignRecapProps> = ({ campaignName='', metrics=[] }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const pad=Math.round(90*scale);
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:pad}}>
    <div style={{fontSize:Math.round(28*scale),color:TOKENS.light,marginBottom:10}}>CAMPAIGN RECAP</div>
    <div style={{fontSize:Math.round(68*scale),fontWeight:800,marginBottom:50}}>{campaignName}</div>
    <div style={{display:'flex',gap:30}}>{metrics.map((m,i)=>{const o=interpolate(frame,[10+i*10,30+i*10],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); return <div key={i} style={{flex:1,background:TOKENS.card,borderRadius:20,padding:30,opacity:o}}><div style={{fontSize:Math.round(48*scale),fontWeight:800,color:TOKENS.primary}}>{m.value}</div><div style={{fontSize:Math.round(24*scale),color:TOKENS.light,marginTop:8}}>{m.label}</div></div>;})}</div>
    
  </AbsoluteFill>;
};
