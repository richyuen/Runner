// What a stretch of the game sounds like from start to finish, music and effects together, without a sound card.
//   node tools/playtest/hear.mjs <out dir> "<query>" <seconds> [WxH]
// Plays it at a fixed timestep, notes down everything it asks the sound engine for, and has the same engine render that.
// Writes a WAV and a spectrogram, and prints how loud every second of it is. Scenes of an evening are named where they start.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch, open } from './browser.mjs';

const [out, query, secs, size = '640x360'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const [width, height] = size.split('x').map(Number);
const { browser, page, errors } = await launch({ width, height });

try {
  const desk = await browser.newPage();
  const [log] = await Promise.all([
    (async () => {
      await open(page, `http://localhost:5180/?manual&${query}`);
      return page.evaluate((n) => {
        const g = window.__game;
        const log = [];
        let t = 0;
        const note = (what, f) => (...a) => (log.push([t, what, ...a]), f?.(...a));
        for (const k of ['section', 'sfx', 'gap', 'muffle', 'tension']) g.audio[k] = note(k, g.audio[k].bind(g.audio));
        const scenes = g.cuts.evening.scenes;
        for (const k of Object.keys(scenes)) {
          const f = scenes[k];
          scenes[k] = () => (log.push([t, 'scene', k]), f());
        }
        for (; t < n; t += 1 / 60) g.update(1 / 60);
        return log;
      }, +secs);
    })(),
    (async () => {
      await desk.goto('http://localhost:5180/tools/playtest/listen.html');
      await new Promise((r) => setTimeout(r, 1200));
      await desk.waitForFunction('window.__listen');
      await desk.evaluate(() => window.__listen.prepare());
    })(),
  ]);
  const { pcm, loud } = await desk.evaluate((l, n) => window.__listen.replay(l, n), log, +secs);
  const data = Buffer.from(pcm, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  const wav = path.join(out, 'hear.wav');
  fs.writeFileSync(wav, Buffer.concat([h, data]));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-lavfi', 'showspectrumpic=s=1600x360:legend=0:scale=log:fscale=log:start=40:stop=12000', path.join(out, 'hear.png')]);
  const at = (i) => log.filter((e) => e[1] !== 'muffle' && e[1] !== 'tension' && Math.floor(e[0] * 2) === i);
  loud.forEach((db, i) => {
    const e = at(i);
    const scene = e.filter((x) => x[1] === 'scene').map((x) => x[2].toUpperCase()).join(' ');
    const music = e.filter((x) => x[1] === 'section').map((x) => `♪${x[2]}${x[4] ? '@' + x[4] : ''}`).join(' ');
    const fx = e.filter((x) => x[1] === 'sfx').map((x) => x[2]);
    const names = [...new Set(fx)].map((f) => f + (fx.filter((y) => y === f).length > 1 ? '×' + fx.filter((y) => y === f).length : '')).join(' ');
    console.log(`${(i / 2).toFixed(1).padStart(5)} ${String(db.toFixed(0)).padStart(4)} ${'#'.repeat(Math.max(0, Math.round((db + 50) / 1.5))).padEnd(28)} ${[scene, music, names].filter(Boolean).join('  ')}`);
  });
} finally {
  const real = [...new Set(errors)].filter((e) => !/favicon|404/.test(e));
  if (real.length) console.log('ERRORS', real.slice(0, 5));
  await browser.close();
}
