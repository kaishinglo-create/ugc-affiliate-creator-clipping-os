import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { TOKENS, FONT } from './shared';
export type BookTrailerProps = { bookTitle?: string; author?: string; hook?: string; cta?: string };
export const BookTrailer: React.FC<BookTrailerProps> = ({ bookTitle='Your Book Title', author='Author Name', hook='A story that changes everything.', cta='Available now' }) => {
  const frame=useCurrentFrame(); const o=interpolate(frame,[0,25],[0,1],{extrapolateRight:'clamp'});
  return <AbsoluteFill style={{backgroundColor:TOKENS.bg,color:TOKENS.text,fontFamily:FONT,justifyContent:'center',alignItems:'center'}}>
    <div style={{textAlign:'center',opacity:o,padding:100}}>
      <div style={{fontSize:28,color:TOKENS.light,letterSpacing:6,marginBottom:24}}>BOOK TRAILER</div>
      <div style={{fontSize:84,fontWeight:800,marginBottom:20}}>{bookTitle}</div>
      <div style={{fontSize:36,color:TOKENS.light,marginBottom:40}}>by {author}</div>
      <div style={{fontSize:34,maxWidth:1100,margin:'0 auto 40px',lineHeight:1.4}}>{hook}</div>
      <div style={{display:'inline-block',background:TOKENS.primary,padding:'18px 40px',borderRadius:14,fontSize:32,fontWeight:700}}>{cta}</div>
    </div>
  </AbsoluteFill>;
};
