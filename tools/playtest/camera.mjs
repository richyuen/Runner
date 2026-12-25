// Checks that the camera never ends up inside anything, and that she is never out of sight for long.
//   node tools/playtest/camera.mjs [days] [seeds]
import { launch, open } from './browser.mjs';

const [days = '4', seeds = '4'] = process.argv.slice(2);
const ZONES = ['street', 'bike', 'bus', 'station', 'train', 'office'];
const jobs = ZONES.flatMap((zone) => Array.from({ length: +days }, (_, d) => Array.from({ length: +seeds }, (_, s) => ({ zone, day: d + 1, seed: s * 13 + 3 }))).flat());
const { browser, page, errors } = await launch({ width: 320, height: 180 });
const out = {};
const go = async (p) => {
  await open(p, 'http://localhost:5180/?manual&auto');
  for (let j; (j = jobs.shift()); ) {
    const r = await p.evaluate(({ zone, day, seed }) => {
      const g = window.__game;
      g.seed = seed;
      g.warp(zone, day, false);
      g.left = 59;
      const r = { frames: 0, inside: 0, by: {}, hidden: 0, worst: 0 };
      let gone = 0;
      for (let i = 0; i < 60 * 60 && g.state !== 'late'; i++) {
        g.update(1 / 60);
        if (g.zone.id !== zone || g.player.s >= g.level.length) break;
        if (g.leading) continue;
        r.frames++;
        const c = g.rig.cam.position;
        const s = -c.z;
        for (const o of g.level.obstacles) {
          const k = o.kind;
          if (o.hit || Math.abs(o.s - s) > k.l || Math.abs(o.x - c.x) > k.w - 0.05) continue;
          const y = c.y - g.zone.ground(o.s);
          if (y > k.y0 + 0.05 && y < k.y1 - 0.05) { r.inside++; r.by[o.name] = (r.by[o.name] ?? 0) + 1; break; }
        }
        // straight line from the lens to her chest
        const p = g.player;
        const hy = g.zone.ground(p.s) + p.y + 1;
        let seen = true;
        for (const o of g.level.obstacles) {
          const k = o.kind;
          if (o.hit || o.s - k.l > p.s || o.s + k.l < s) continue;
          for (let t = 0.08; t < 1 && seen; t += 0.08) {
            const q = s + (p.s - s) * t;
            const x = c.x + (p.x - c.x) * t;
            const y = c.y + (hy - c.y) * t - g.zone.ground(q);
            if (Math.abs(o.s - q) < k.l && Math.abs(o.x - x) < k.w - 0.05 && y > k.y0 && y < k.y1) seen = false;
          }
          if (!seen) break;
        }
        gone = seen ? 0 : gone + 1;
        if (!seen) r.hidden++;
        r.worst = Math.max(r.worst, gone / 60);
      }
      return r;
    }, j);
    const o = (out[j.zone] ??= { frames: 0, inside: 0, hidden: 0, worst: 0, by: {} });
    o.frames += r.frames; o.inside += r.inside; o.hidden += r.hidden; o.worst = Math.max(o.worst, r.worst);
    for (const [k, n] of Object.entries(r.by)) o.by[k] = (o.by[k] ?? 0) + n;
  }
};
try {
  const pages = [page, ...(await Promise.all(Array.from({ length: 4 }, () => browser.newPage())))];
  await Promise.all(pages.map(go));
  console.table(Object.fromEntries(ZONES.map((z) => [z, { frames: out[z].frames, 'inside %': +((100 * out[z].inside) / out[z].frames).toFixed(2), 'hidden %': +((100 * out[z].hidden) / out[z].frames).toFixed(2), 'longest hidden s': +out[z].worst.toFixed(2), what: JSON.stringify(out[z].by).slice(0, 90) }])));
} finally {
  const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 5));
  await browser.close();
}
