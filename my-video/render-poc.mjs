import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';

const entry = path.resolve('src/index.ts');
const out = path.resolve('out/ugc-os-trailer.mp4');
const browserExecutable = '/tmp/chromium-nosandbox.sh';
const chromiumOptions = { enableMultiProcessOnLinux: false, gl: 'angle' };

console.log('Bundling...');
const bundled = await bundle({ entryPoint: entry, publicDir: path.resolve('public') });
console.log('Selecting composition...');
const composition = await selectComposition({
  serveUrl: bundled,
  id: 'UgcOsTrailer',
  chromiumOptions,
  browserExecutable,
});
console.log('Rendering...', composition.durationInFrames, 'frames @', composition.fps, 'fps', composition.width, 'x', composition.height);
const start = Date.now();
await renderMedia({
  composition,
  serveUrl: bundled,
  codec: 'h264',
  outputLocation: out,
  browserExecutable,
  chromiumOptions,
  concurrency: 1,
  imageFormat: 'jpeg',
  onProgress: ({progress, renderedFrames, encodedFrames}) => {
    if (renderedFrames % 30 === 0 || progress === 1) {
      const elapsed = ((Date.now()-start)/1000).toFixed(0);
      console.log(`progress=${(progress*100).toFixed(1)}% rendered=${renderedFrames}/${composition.durationInFrames} encoded=${encodedFrames} elapsed=${elapsed}s`);
    }
  },
});
const ms = Date.now() - start;
console.log(`DONE in ${(ms/1000).toFixed(1)}s -> ${out}`);
