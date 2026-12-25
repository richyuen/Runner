// Photographs every screen, overlay included, at desktop and phone sizes.
//   node tools/playtest/screens.mjs <out dir> [screen,screen…]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch, open } from './browser.mjs';

const [out, only] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const step = (page, sec) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__game.update(1 / 60); }, Math.round(sec * 60));
const until = (page, state) => page.evaluate((s) => { const g = window.__game; let n = 0; while (g.state !== s && n++ < 6000) g.update(1 / 60); return g.state === s; }, state);
/** Freeze every animation this many milliseconds in. */
const freeze = (page, ms) => page.evaluate((t) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; } }, ms);
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
/** Pretend some days have already gone by. */
const history = (page) => page.evaluate(() => { const g = window.__game; g.day = 4; g.days = [{ day: 1, spare: 24.31 }, { day: 2, spare: 13.02 }, { day: 3, spare: 6.4 }]; g.scoreV = 48210; g.dist = 3920; });

const SCREENS = {
  title: ['', async (p) => { await step(p, 1); await rest(300); }],
  run: ['zone=street&auto&seed=7', async (p) => { await step(p, 5.5); await rest(800); await p.evaluate(() => { const g = window.__game; g.flow = 29; g.scoreV = 8450; g.hud.clock(28.4, true); g.hud.score(8450, 4, 1, 0.6); g.hud.pop('Close'); g.hud.pop('Late jump'); g.hud.pop('+1.0', 'time'); g.hud.hint('up'); }); await freeze(p, 160); }],
  slam: ['zone=street&auto&seed=7', async (p) => { await step(p, 0.75); await p.evaluate(() => window.__game.hud.slam('追', 'Chase', 'right')); await freeze(p, 300); }],
  low: ['zone=bike&auto&seed=7&left=9', async (p) => { await p.evaluate(() => (window.__game.left = 9)); await step(p, 3.4); await rest(700); await p.evaluate(() => window.__game.hud.pop('−2.5', 'bad')); await freeze(p, 300); }],
  paused: ['zone=bus&auto&seed=7', async (p) => { await step(p, 3); await p.evaluate(() => window.__game.setPaused(true)); await rest(500); }],
  ontime: ['zone=office&day=4&auto&seed=7', async (p) => { await history(p); await until(p, 'run'); await until(p, 'cut'); await step(p, 1.0); await rest(1300); }],
  late: ['zone=bus&day=4&seed=7', async (p) => { await history(p); await step(p, 2); await p.evaluate(() => (window.__game.left = 0.2)); await until(p, 'late'); await step(p, 2.6); await rest(1400); }],
};
/** Width, height, and the edges a notch or the home bar takes: left, top, right, bottom. Safari's own bars leave a phone much less than its whole screen. */
const SIZES = {
  wide: [1280, 720],
  phone: [402, 654],
  small: [375, 553],
  whole: [390, 844, 0, 59, 0, 34],
  flat: [844, 330, 59, 0, 59, 21],
};
const names = only ? only.split(',') : Object.keys(SCREENS);

await Promise.all(Object.entries(SIZES).map(async ([size, [width, height, left = 0, top = 0, right = 0, bottom = 0]]) => {
  const { browser, page, errors } = await launch({ width, height, mobile: size !== 'wide' });
  try {
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left, top, right, bottom } });
    for (const n of names) {
      const [query, go] = SCREENS[n];
      await open(page, `http://localhost:5180/?manual&${query}`);
      await go(page);
      await page.evaluate(() => window.__game.draw());
      await page.screenshot({ path: path.join(out, `${size}-${n}.png`) });
    }
  } catch (e) {
    console.log('FAILED', size, e.message.split('\n')[0]);
  } finally {
    const seen = [...new Set(errors)].filter((e) => !/404|X3595/.test(e));
    if (seen.length) console.log(size, 'ERRORS', seen.slice(0, 4));
    await browser.close();
  }
}));
// one sheet per size
for (const [size, cols] of [['wide', 2], ['phone', 4], ['small', 4], ['whole', 4], ['flat', 2]]) {
  const files = names.map((n) => path.join(out, `${size}-${n}.png`)).filter((f) => fs.existsSync(f));
  if (files.length < 2) continue;
  const n = files.length;
  const [w, h] = SIZES[size];
  const at = files.map((_, i) => `${(i % cols) * (w + 6)}_${Math.floor(i / cols) * (h + 6)}`).join('|');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}]`).join('')}xstack=inputs=${n}:layout=${at}:fill=black`, path.join(out, `sheet-${size}.png`)]);
}
console.log('done', names.join(' '));
