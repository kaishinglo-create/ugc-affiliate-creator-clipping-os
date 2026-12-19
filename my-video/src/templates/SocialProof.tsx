import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type SocialProofProps = { title?: string; quotes?: string[] };
export const SocialProof: React.FC<SocialProofProps> = ({ title='What creators say', quotes=['"This saved me hours every week."','"The workflow is insanely smooth."','"Best tool for UGC scaling."'] }) => {
  const frame=useCurrentFrame();
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:90}}>
    <div style={{fontSize:60,fontWeight:800,marginBottom:40}}>{title}</div>
    {quotes.slice(0,3).map((q,i)=>{const o=interpolate(frame,[15+i*12,35+i*12],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); return <div key={i} style={{background:TOKENS.card,borderRadius:18,padding:28,marginBottom:20,fontSize:32,opacity:o,borderLeft:`6px solid ${TOKENS.primary}`}}>{q}</div>;})}
    <div style={{position:'absolute',bottom:40,left:90,fontSize:20,color:TOKENS.light}}>Example testimonials / illustrative only</div>
  </AbsoluteFill>;
};
