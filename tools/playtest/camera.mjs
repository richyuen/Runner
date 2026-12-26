// Checks that the camera never ends up inside anything, that she is never out of sight for long, and never off the page.
// The stretches seen from the side are looked at on three shapes of page, and there it also says how long she has from
// something coming onto the page until she gets to it.
//   node tools/playtest/camera.mjs [days] [seeds]
import { launch, open } from './browser.mjs';

const [days = '4', seeds = '4'] = process.argv.slice(2);
const ZONES = ['street', 'bike', 'bus', 'station', 'train', 'office'];
const SIDE = ['street', 'station', 'office'];
const PAGES = [[320, 180], [201, 327], [422, 170]];
const jobs = ZONES.flatMap((zone) => Array.from({ length: +days }, (_, d) => Array.from({ length: +seeds }, (_, s) => ({ zone, day: d + 1, seed: s * 13 + 3, size: PAGES[SIDE.includes(zone) ? (s + d) % 3 : 0] }))).flat());
const out = {};
const go = async (p, size, k, n) => {
  await open(p, 'http://localhost:5180/?manual&auto');
  const mine = jobs.filter((j) => j.size === size).filter((_, i) => i % n === k);
  for (let j; (j = mine.shift()); ) {
    const r = await p.evaluate(({ zone, day, seed }) => {
      const g = window.__game;
      g.seed = seed;
      g.warp(zone, day, false);
      g.left = 59;
      const r = { frames: 0, inside: 0, by: {}, hidden: 0, worst: 0, off: 0, notice: 9 };
      let gone = 0;
      g.update(1 / 60);
      const { side } = g.zone;
      // the things that go by right in front of the lens
      const near = side ? ['s_wipe', 's_trunk'].flatMap((n) => { const t = g.stage.tracks.get(n + '|solid') ?? [...g.stage.tracks.values()].find((q) => q.name === n); if (!t) return []; t.mesh.geometry.computeBoundingBox(); return t.items.map((q) => ({ q, b: t.mesh.geometry.boundingBox })); }) : [];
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
        for (const { q, b } of near) {
          const t = (c.x - q.x) / (c.x - p.x);
          const at = s + (p.s - s) * t;
          const y = c.y + (hy - c.y) * t - q.y;
          if (at > q.s - b.max.z * q.scale && at < q.s - b.min.z * q.scale && y > b.min.y * q.scale && y < b.max.y * q.scale) seen = false;
        }
        if (side) {
          // all of her on the page, and how much warning of what is coming
          for (const up of [0, 1.7]) {
            const v = g.hero.root.position.clone().set(0, hy - 1 + up, -p.s).project(g.rig.cam);
            if (Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) { r.off++; break; }
          }
          const right = g.hero.root.position.clone().set(1, 0, 0).unproject(g.rig.cam).sub(c);
          r.notice = Math.min(r.notice, (s - right.z * (c.x / -right.x) - p.s) / Math.max(p.speed, 1));
        } else for (const o of g.level.obstacles) {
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
    const o = (out[j.zone] ??= { frames: 0, inside: 0, hidden: 0, worst: 0, off: 0, notice: 9, by: {} });
    o.off += r.off; o.notice = Math.min(o.notice, r.notice);
    o.frames += r.frames; o.inside += r.inside; o.hidden += r.hidden; o.worst = Math.max(o.worst, r.worst);
    for (const [k, n] of Object.entries(r.by)) o.by[k] = (o.by[k] ?? 0) + n;
  }
};
// a tab in the background does not notice its page changing shape, so each shape has a browser to itself
const errors = [];
await Promise.all(PAGES.flatMap((size, i) => Array.from({ length: i ? 1 : 3 }, (_, k) => [size, k, i ? 1 : 3])).map(async ([size, k, n]) => {
  const { browser, page, errors: seen } = await launch({ width: size[0], height: size[1] });
  try {
    await go(page, size, k, n);
  } finally {
    errors.push(...seen);
    await browser.close();
  }
}));
console.table(Object.fromEntries(ZONES.map((z) => [z, { frames: out[z].frames, 'inside %': +((100 * out[z].inside) / out[z].frames).toFixed(2), 'hidden %': +((100 * out[z].hidden) / out[z].frames).toFixed(2), 'longest hidden s': +out[z].worst.toFixed(2), 'off the page %': +((100 * out[z].off) / out[z].frames).toFixed(2), 'warning s': out[z].notice < 9 ? +out[z].notice.toFixed(2) : '-', what: JSON.stringify(out[z].by).slice(0, 90) }])));
const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
if (seen.length) console.log('ERRORS', seen.slice(0, 5));
