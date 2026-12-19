import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type UgcProductAdProps = { productName?: string; headline?: string; cta?: string; priceLabel?: string; productImage?: string; brandColor?: string };
export const UgcProductAd: React.FC<UgcProductAdProps> = ({ productName='', headline='', cta='', priceLabel='', productImage='', brandColor=TOKENS.primary }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const pad=Math.round(90*scale);
  const o=interpolate(frame,[0,20],[0,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,padding:pad}}>
    <div style={{opacity:o}}>
      <div style={{fontSize:Math.round(28*scale),color:TOKENS.light,marginBottom:Math.round(16*scale)}}>UGC PRODUCT AD</div>
      <div style={{fontSize:Math.round(76*scale),fontWeight:800,marginBottom:Math.round(20*scale)}}>{headline}</div>
      <div style={{fontSize:Math.round(40*scale),color:TOKENS.accent,marginBottom:Math.round(18*scale)}}>{productName}</div>
      {priceLabel ? <div style={{fontSize:Math.round(34*scale),color:TOKENS.success,marginBottom:Math.round(30*scale)}}>{priceLabel}</div> : null}
      {productImage ? <Img src={staticFile(productImage)} style={{width:Math.round(140*scale),height:Math.round(140*scale),objectFit:'cover',borderRadius:Math.round(12*scale),marginTop:Math.round(8*scale)}} /> : null}
      <div style={{marginTop:Math.round(24*scale),display:'inline-block',background:brandColor,padding:`${Math.round(20*scale)}px ${Math.round(42*scale)}px`,borderRadius:Math.round(14*scale),fontSize:Math.round(34*scale),fontWeight:700}}>{cta}</div>
    </div>
  </AbsoluteFill>;
};
