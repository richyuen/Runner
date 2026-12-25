// Renders look-development stills: node tools/playtest/look.mjs <outdir> [view:frames[:query]] ...
import { launch, open } from './browser.mjs';
import fs from 'node:fs';
const [out = 'shots', ...views] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { browser, page, errors } = await launch({ width: 1280, height: 720 });
try {
  for (const v of views.length ? views : ['back:40']) {
    const [view, frames = '40', extra = ''] = v.split(':');
    await open(page, `http://localhost:5180/?manual&view=${view}&${extra}`);
    const ms = await page.evaluate((n) => {
      const L = window.__look;
      for (let i = 0; i < n; i++) L.step(1 / 60);
      const t = performance.now();
      L.draw();
      const gl = L.pipe.renderer.getContext();
      gl.finish();
      return { ms: performance.now() - t, calls: L.pipe.renderer.info.render.calls, tris: L.pipe.renderer.info.render.triangles };
    }, +frames);
    const data = await page.evaluate(() => { window.__look.draw(); return document.getElementById('view').toDataURL('image/jpeg', 0.92); });
    const f = `${out}/${view}_${frames}.jpg`;
    fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
    console.log(f, JSON.stringify(ms));
  }
} finally {
  if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].slice(0, 8).join('\n'));
  await browser.close();
}
