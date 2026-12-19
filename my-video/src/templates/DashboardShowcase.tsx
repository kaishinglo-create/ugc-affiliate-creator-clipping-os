import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type DashboardShowcaseProps = { title?: string; subtitle?: string };
export const DashboardShowcase: React.FC<DashboardShowcaseProps> = ({ title='UGC OS Dashboard', subtitle='One command center for your business' }) => {
  const frame=useCurrentFrame(); const o=interpolate(frame,[0,20],[0,1],{extrapolateRight:'clamp'}); const scale=interpolate(frame,[0,120],[1.02,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT}}>
    <div style={{padding:'50px 80px 20px'}}><div style={{fontSize:56,fontWeight:800}}>{title}</div><div style={{fontSize:28,color:TOKENS.light}}>{subtitle}</div></div>
    <div style={{margin:'20px 80px',borderRadius:24,overflow:'hidden',opacity:o,transform:`scale(${scale})`,border:`1px solid ${TOKENS.card}`}}>
      <Img src={staticFile('owner-cockpit-command-center.png')} style={{width:'100%'}} />
    </div>
  </AbsoluteFill>;
};
