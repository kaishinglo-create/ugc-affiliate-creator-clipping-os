import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type ProductShowcaseProps = { productName?: string; benefits?: string[]; cta?: string; priceLabel?: string };
export const ProductShowcase: React.FC<ProductShowcaseProps> = ({ productName='', benefits=[], cta='', priceLabel='' }) => {
  const frame = useCurrentFrame(); const scale=useLayoutScale(); const pad=Math.round(90*scale);
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:pad}}>
    <div style={{color:TOKENS.light,fontSize:Math.round(28*scale),marginBottom:Math.round(12*scale)}}>PRODUCT SHOWCASE</div>
    <div style={{fontSize:Math.round(72*scale),fontWeight:800,marginBottom:Math.round(20*scale)}}>{productName}</div>
    {priceLabel ? <div style={{fontSize:Math.round(40*scale),color:TOKENS.success,marginBottom:Math.round(30*scale)}}>{priceLabel}</div> : null}
    <div style={{marginTop:Math.round(20*scale)}}>
      {benefits.slice(0,4).map((b,i)=>{ const o=interpolate(frame,[15+i*10,30+i*10],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}); return <div key={i} style={{opacity:o,fontSize:Math.round(36*scale),marginBottom:Math.round(18*scale),color:TOKENS.text}}>✓ <span style={{color:TOKENS.light}}>{b}</span></div>; })}
    </div>
    <div style={{position:'absolute',bottom:pad,left:pad,background:TOKENS.primary,padding:`${Math.round(18*scale)}px ${Math.round(36*scale)}px`,borderRadius:Math.round(14*scale),fontSize:Math.round(32*scale),fontWeight:700}}>{cta}</div>
  </AbsoluteFill>;
};
