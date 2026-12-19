import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { runRemotionRender } from '../src/remotion-render.js';
const r = await runRemotionRender('props-third', {
 compositionId:'UgcProductAd', outputName:`third-${Date.now()}`, project:'my-video', profile:'PREVIEW',
 frameRange:{start:30,end:31}, inputProps:{productName:'THIRD PRODUCT', headline:'THIRD HEADLINE', cta:'THIRD CTA', priceLabel:'129 EUR'}, timeoutMs:180000,
});
if (!r.ok || !r.outputPath) { console.log(JSON.stringify(r)); process.exit(1); }
const p=spawnSync('ffmpeg',['-v','error','-i',r.outputPath,'-frames:v','1','-f','rawvideo','-pix_fmt','rgba','pipe:1'],{maxBuffer:32*1024*1024});
console.log(JSON.stringify({outputPath:r.outputPath,frameHash:crypto.createHash('sha256').update(p.stdout).digest('hex')}));
