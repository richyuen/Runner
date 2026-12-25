// Contact sheets of the game running with the autopilot on, at a fixed timestep.
//   node tools/playtest/film.mjs <out.jpg> "<query>" <start s> <step s> <frames> [cols] [WxH] [hud]
// <start s> may also name a state (title, cut, run, late): it then runs until the game gets there.
// Anything after an @ in the query is run just before the first frame, with the game as `g`: "zone=bike&auto@g.drink()".
// Several sheets can be made in one go by separating the arguments with "--".
import { launch, open } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const jobs = process.argv.slice(2).join('\u0001').split('\u0001--\u0001').map((j) => j.split('\u0001'));

async function sheet([out, what, start = '0', step = '0.25', count = '12', cols = '4', size = '640x360', hud]) {
  const [query, js] = what.split('@');
  const [width, height] = size.split('x').map(Number);
  const { browser, page, errors } = await launch({ width, height, mobile: width < height });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  try {
    await open(page, `http://localhost:5180/?manual&${query}`);
    const adv = (sec) =>
      page.evaluate(async (n) => {
        // the overlay animates in real time: bring it along, up to a tenth of a second at a go
        let late = 0;
        for (let i = 1; i <= n; i++) {
          window.__game.update(1 / 60);
          late += 1000 / 60;
          if (i % 6 && i < n) continue;
          for (const a of document.getAnimations()) {
            a.pause();
            const end = a.effect.getComputedTiming().endTime;
            const t = (a.currentTime ?? 0) + late;
            if (t < end) a.currentTime = t;
            else if (end < Infinity) a.finish();
          }
          late = 0;
          await Promise.resolve();
        }
      }, Math.round(sec * 60));
    if (Number.isNaN(+start)) {
      const t = await page.evaluate((want) => {
        const g = window.__game;
        let n = 0;
        while (g.state !== want && n < 60 * 90) {
          g.update(1 / 60);
          n++;
        }
        return n / 60;
      }, start);
      console.log(path.basename(out), `reached '${start}' after ${t.toFixed(1)} s`);
    } else await adv(+start);
    if (js) await page.evaluate((code) => new Function('g', code)(window.__game), js);
    let info = '';
    for (let i = 0; i < +count; i++) {
      if (i) await adv(+step);
      const f = path.join(dir, String(i).padStart(3, '0') + '.jpg');
      if (hud) {
        await page.evaluate(() => window.__game.draw());
        await page.screenshot({ path: f, type: 'jpeg', quality: 92 });
      } else {
        const data = await page.evaluate(() => {
          window.__game.draw();
          return document.getElementById('view').toDataURL('image/jpeg', 0.92);
        });
        fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
      }
    }
    info = await page.evaluate(() => {
      const g = window.__game;
      const r = g.pipe.renderer.info.render;
      return `${g.state} zone=${g.zone.id} day=${g.day} s=${g.player.s.toFixed(0)}/${g.level.length.toFixed(0)} left=${g.left.toFixed(1)} hits=${g.hits} calls=${r.calls} tris=${(r.triangles / 1000) | 0}k`;
    });
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(dir, '%03d.jpg'), '-frames:v', '1', '-vf', `tile=${cols}x${Math.ceil(+count / +cols)}:padding=4`, '-q:v', '3', out]);
    console.log(out, info);
  } finally {
    if (errors.length) console.log(out, 'ERRORS\n  ' + [...new Set(errors)].filter((e) => !/favicon|404/.test(e)).slice(0, 6).join('\n  '));
    fs.rmSync(dir, { recursive: true, force: true });
    await browser.close();
  }
}

// a few at a time: each one is a whole GPU-backed browser
const queue = [...jobs];
await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, async () => { while (queue.length) await sheet(queue.shift()).catch((e) => console.log('FAILED', e.message.split('\n')[0])); }));
