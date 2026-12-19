import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT, useLayoutScale } from './shared';
export type ProductPriceOverlayProps = { productName?: string; priceLabel?: string; cta?: string };
export const ProductPriceOverlay: React.FC<ProductPriceOverlayProps> = ({ productName='', priceLabel='', cta='' }) => {
  const frame=useCurrentFrame(); const scale=useLayoutScale(); const animScale=interpolate(frame,[0,15],[0.8,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,justifyContent:'center',alignItems:'center'}}>
    <div style={{transform:`scale(${animScale})`,textAlign:'center'}}>
      <div style={{fontSize:Math.round(42*scale),color:TOKENS.light,marginBottom:20}}>{productName}</div>
      <div style={{fontSize:Math.round(120*scale),fontWeight:900,color:TOKENS.success,marginBottom:24}}>{priceLabel}</div>
      <div style={{display:'inline-block',background:TOKENS.primary,padding:'18px 36px',borderRadius:14,fontSize:Math.round(32*scale),fontWeight:700}}>{cta}</div>
      
    </div>
  </AbsoluteFill>;
};
