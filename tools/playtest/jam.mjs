// Lays out the traffic jam a few hundred times without a browser, and fails if anything in it is too short or too long to
// be what it is, stands inside something else or on a crossing, now or once everybody has moved up, or has nothing to
// stand on.
//   node tools/playtest/jam.mjs [seeds per day]
import { createServer } from 'vite';

const nothing = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === 'then' ? undefined : nothing), apply: () => nothing, set: () => true });
globalThis.document = { createElement: () => nothing };

const [seeds = 40] = process.argv.slice(2).map(Number);
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const [{ ZONES, speedOf, layOut }, { ROOF }, { BODIES, jamScenery }, { ALL }, { Rng }] = await Promise.all(
  ['game/zones', 'game/kinds', 'world/jam', 'world/traffic', 'core/math'].map((m) => vite.ssrLoadModule(`/src/${m}.ts`)),
);
const z = ZONES.bus;
const body = new Map(BODIES.map((b) => [b.prop, b]));
const long = new Map([...ALL, ...BODIES.map((b) => [b.prop, b.long])]);
const wrong = new Map();
const note = (what) => wrong.set(what, (wrong.get(what) ?? 0) + 1);
let streets = 0;
let metres = 0;
const open = [0, 0, 0, 0];
for (const day of [1, 2, 3, 5, 8, 12])
  for (let seed = 1; seed <= seeds; seed++) {
    const all = [];
    const stage = {
      place: (prop, s, x, o = {}) => {
        const q = { prop, s, x, y: o.y ?? 0, ry: o.ry ?? 0, rx: 0, sz: o.sz ?? 1, inst: o.inst ?? [0, 1, 0, 0], hidden: false };
        all.push(q);
        return q;
      },
    };
    const rng = new Rng(seed * 7919 + day);
    const level = layOut(z, stage, rng, speedOf(z, day, 16 / 9), day);
    const { lines, riders } = jamScenery(stage, rng, level.length, z.spacing, level.obstacles, z.ahead);
    streets++;

    const wheels = all.filter((q) => long.has(q.prop) && !q.hidden && q.y < 0.1 - ROOF).map((q) => ({ q, half: (long.get(q.prop) * q.sz) / 2, lane: Math.round(q.x / z.spacing) + 1 }));
    for (const { q, half } of wheels) {
      const b = body.get(q.prop);
      if (b && (half * 2 < b.least - 0.01 || half * 2 > b.most + 0.01)) note(`${q.prop} ${(half * 2).toFixed(0)} m long`);
    }
    const jammed = (when) => {
      for (let lane = -1; lane < 4; lane++) {
        const row = wheels.filter((w) => w.lane === lane).sort((a, b) => a.q.s - b.q.s);
        row.forEach((b, i) => {
          const a = row[i - 1];
          if (a && a.q.s + a.half > b.q.s - b.half + 0.02) note(`${a.q.prop} inside ${b.q.prop} ${when}`);
        });
      }
      for (const c of all) if (c.prop === 'r_zebra') for (const { q, half } of wheels) if (Math.abs(q.s - c.s) < half + 1.3) note(`${q.prop} on a crossing ${when}`);
    };
    for (const r of riders) for (const q of all) if (/^(walk|p)\d/.test(q.prop) && q.y < 0.2 - ROOF && Math.abs(q.x - r.props[0].x) < 0.6 && (q.s - r.s) * r.v > 0) note('scooter into somebody on foot');
    jammed('from the start');
    for (let t = 0; t < 30; t += 0.1) for (const l of lines) l.update(0.1, 1e4, 0, () => {});
    jammed('once they have moved up');

    const holes = level.obstacles.filter((o) => o.name === 'r_hole');
    for (const o of holes) if (!o.props.length) note('nothing to come down on');
    // what hangs from a wire needs nothing under it
    for (const o of level.obstacles)
      if (!o.kind.deep && !o.kind.span && !wheels.some(({ q, half, lane }) => body.has(q.prop) && lane === o.lane && q.s - half < o.s - o.kind.l && q.s - half + 2 * half * (body.get(q.prop).load ?? 1) > o.s + o.kind.l)) note(`${o.name} on nothing`);
    for (let s = 0; s < level.length; s++, metres++) open[[0, 1, 2].filter((l) => holes.some((o) => o.lane === l && Math.abs(o.s - s) < o.kind.l)).length]++;
  }
const share = open.map((n) => `${Math.round((100 * n) / metres)} %`);
console.log(`${streets} streets. There are cars instead of roofs in none of her lanes ${share[0]} of the way, in one ${share[1]}, in two ${share[2]} and in all three ${share[3]}.`);
if (wrong.size) console.table([...wrong].sort((a, b) => b[1] - a[1]).map(([what, times]) => ({ what, times })));
console.log(wrong.size ? 'Something is wrong with the traffic.' : 'Everything fits, and everything stands on something.');
await vite.close();
process.exit(wrong.size ? 1 : 0);
