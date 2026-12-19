import { runRemotionRender } from '../src/remotion-render.js';
const r = await runRemotionRender('props-test', {
 compositionId:'UgcProductAd', outputName:`props-test-${Date.now()}`, project:'my-video', profile:'PREVIEW',
 frameRange:{start:30,end:35}, inputProps:{productName:'ACME PROOF', headline:'HEADLINE PROOF', cta:'CTA PROOF', priceLabel:'49 EUR'}, timeoutMs:180000,
});
console.log(JSON.stringify(r));
