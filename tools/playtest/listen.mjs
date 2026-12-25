// Renders the music and the effects without a sound card, and measures what comes out.
//   node tools/playtest/listen.mjs <out dir> [seconds per section]
// Writes a WAV for each section, one with every effect in a row, and a spectrogram of each.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';

const [out, secs = '12'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { browser, page, errors } = await launch({ width: 320, height: 200 });

const wav = (f, b64) => {
  const pcm = Buffer.from(b64, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(f, Buffer.concat([h, pcm]));
};

const run = (args) => new Promise((ok, no) => execFile('ffmpeg', args, { encoding: 'utf8', maxBuffer: 1 << 24 }, (e, _o, err) => (e ? no(e) : ok(err))));

try {
  const ready = async (p) => {
    await p.goto('http://localhost:5180/tools/playtest/listen.html');
    // the dev server reloads pages when a file has just been saved: let that happen first
    await new Promise((r) => setTimeout(r, 1200));
    await p.waitForFunction('window.__listen');
    return p.evaluate(() => window.__listen.prepare());
  };
  const pages = [page, ...(await Promise.all([1, 2, 3].map(() => browser.newPage())))];
  const took = await Promise.all(pages.map(ready));
  console.log('synthesis', Math.min(...took).toFixed(0), 'ms');
  const names = await page.evaluate(() => window.__listen.names());
  const jobs = [...names.sections.map((s) => ['music-' + s, { section: s, tension: 0 }]), ['music-office-tense', { section: 'office', tension: 1 }], ['effects', { effects: true }]];
  const rows = [];
  const queue = jobs.map((j, i) => [i, ...j]);
  await Promise.all(pages.map(async (p) => {
    for (let q; (q = queue.shift()); ) {
      const [i, name, job] = q;
      const r = await p.evaluate((j, n) => window.__listen.render(j, n), job, +secs);
      const f = path.join(out, name + '.wav');
      wav(f, r.pcm);
      const [text] = await Promise.all([
        run(['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']),
        run(['-loglevel', 'error', '-y', '-i', f, '-lavfi', 'showspectrumpic=s=900x200:legend=0:scale=log:fscale=log:start=30:stop=16000', path.join(out, name + '.png')]),
      ]);
      const pick = (re) => +(text.slice(text.lastIndexOf('Summary')).match(re)?.[1] ?? NaN);
      rows[i] = { name, lufs: pick(/I:\s+(-?[\d.]+)/), truePeak: pick(/Peak:\s+(-?[\d.]+)/), 'onsets/s': r.onsets, clipped: r.clipped, 'bass gaps dB': r.gaps, 'low/mid/high %': r.bands.join(' / ') };
    }
  }));
  console.table(rows);
  console.log('effects in order, one every 0.9 s:', names.effects.join(' '));
} finally {
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 5));
  await browser.close();
}
