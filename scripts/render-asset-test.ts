import { runRemotionRender } from '../src/remotion-render.js';
const r = await runRemotionRender('asset-test', {
 compositionId:'UgcProductAd', outputName:`asset-test-${Date.now()}`, project:'my-video', profile:'PREVIEW',
 frameRange:{start:30,end:35}, inputProps:{productName:'ASSET PROOF', headline:'ASSET HEADLINE', cta:'ASSET CTA', priceLabel:'79 EUR', productImage:'assets/test-product.png', brandColor:'#2563EB'}, timeoutMs:180000,
});
console.log(JSON.stringify(r));
