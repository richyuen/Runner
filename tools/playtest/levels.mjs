// Plays thousands of generated levels without a browser and fails if the safe route ever isn't: at an even pace,
// after a coffee and after running into something, both of which put her somewhere else than the generator expected.
// The stretches seen from the side are laid out to suit the page, so those are played on a narrow, a middling and a wide one.
//   node tools/playtest/levels.mjs [seeds per zone and day] [zone] [-v]
import { createServer } from 'vite';

// the renderer paints its brush textures as it loads; give it a canvas that ignores everything
const nothing = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === 'then' ? undefined : nothing), apply: () => nothing, set: () => true });
globalThis.document = { createElement: () => nothing };

const [seeds = 40, only] = process.argv.slice(2).filter((a) => a !== '-v').map((a) => (Number.isNaN(+a) ? a : +a));
const loud = process.argv.includes('-v');
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const [{ drift }, { Player }, { Bot }, { contact }, { ZONES, ORDER, speedOf, layOut }, { terrain, topOf }, { Rng }] = await Promise.all(
  ['Level', 'Player', 'Bot', 'collide', 'zones', 'side', '../core/math'].map((m) => vite.ssrLoadModule(m.startsWith('..') ? '/src/core/math.ts' : `/src/game/${m}.ts`)),
);
const stage = { place: (_n, s, x, o = {}) => ({ s, x, y: o.y ?? 0, inst: o.inst ?? [0, 0, 0, 0], hidden: false }) };
let runs = 0;
let bad = 0;
const rows = [];
const why = new Map();
const DAYS = [1, 2, 3, 5, 8, 12];
const UPSETS = ['', 'coffee', 'crash'];
const PAGES = { upright: 402 / 654, desktop: 16 / 9, sideways: 844 / 340 };
for (const id of ORDER) {
  if (only && only !== id) continue;
  const z = ZONES[id];
  let obs = 0;
  let secs = 0;
  let ticks = 0;
  let steps = 0;
  for (const day of DAYS)
    for (let n = 0; n < seeds * UPSETS.length; n++) {
      const seed = 1 + Math.floor(n / UPSETS.length);
      const upset = UPSETS[n % UPSETS.length];
      const [page, aspect] = Object.entries(PAGES)[seed % 3];
      const cruise = speedOf(z, day, aspect);
      const level = layOut(z, stage, new Rng(seed * 7919 + day), cruise, day);
      const p = new Player();
      p.reset(z.spacing, cruise, z.side ? terrain(level) : null);
      p.speed = cruise * 0.9;
      const bot = new Bot();
      const dt = 1 / 60;
      let t = 0;
      let hit = null;
      // something happens somewhere along the way, and for a while nothing can hurt her
      const when = upset ? 1 + ((seed * 0.37) % 1) * z.seconds * 0.7 : Infinity;
      let rush = 0;
      let safe = 0;
      while (p.s < level.length && t < 60 && !hit) {
        bot.drive(p, level, dt);
        if (t < when && t + dt >= when) {
          if (upset === 'coffee') [rush, safe] = [4.6, 5.1];
          else {
            p.trip(0.12);
            p.speed = -4.5;
            safe = 1.15;
          }
        }
        p.update(dt, rush > 0 ? 1.32 : 1);
        rush -= dt;
        safe -= dt;
        t += dt;
        for (const o of level.obstacles) {
          if (o.kind.move && o.s > p.s - 14) {
            if (!o.awake && p.s >= o.wakeAt) o.awake = true;
            if (o.awake) drift(o, p, dt);
          }
          if (Math.abs(o.s - p.s) > 12 || o.hit) continue;
          const c = contact(p, o);
          if (c === 'top') p.jump(0.92, true);
          else if (c === 'ledge') p.mount(topOf(o, p.s));
          else if (c === 'hit' && safe > 0) {
            // she climbs over what she cannot knock out of the way
            if (o.kind.top && rush <= 0) p.mount(topOf(o, p.s));
            else o.hit = true;
          } else if (c === 'hit') {
            o.touch += dt;
            if (o.kind.way === 'block' ? o.lane === p.lane || o.touch > 0.06 : o.touch > 0.05) hit = o;
          } else if (c !== 'none') o.touch = 0;
          else if (o.touch > 0 && o.s + o.kind.l < p.s - 0.2) hit = o;
        }
      }
      runs++;
      obs += level.obstacles.length;
      ticks += level.pickups.length;
      steps += level.path.length;
      secs += t;
      if (hit || p.s < level.length) {
        bad++;
        const k = `${id} day ${day}${z.side ? `, ${page}` : ''}${upset && ` after a ${upset}`}: ${hit ? `${hit.name} (${hit.kind.way})${z.side ? '' : ` lane ${hit.lane}`}` : 'never got there'}`;
        why.set(k, (why.get(k) ?? 0) + 1);
        if (loud && hit) {
          console.log(`${k}, seed ${seed}: hit at s=${p.s.toFixed(1)} y=${p.y.toFixed(2)}, she is in lane ${p.lane} going ${p.speed.toFixed(1)} m/s; it spans ${(hit.s - hit.kind.l).toFixed(1)}..${(hit.s + hit.kind.l).toFixed(1)}, made at ${hit.s0.toFixed(1)}`);
          for (const q of level.path.filter((q) => Math.abs(q.s - p.s) < 45)) console.log(`    step s=${q.s.toFixed(1)} lane ${q.lane} open ${q.open.toFixed(1)} ${q.way ?? ''} ${q.lead?.toFixed(2) ?? ''}`);
          if (z.side) for (const q of level.obstacles.filter((q) => Math.abs(q.s - p.s) < 45)) console.log(`    ${q.name} ${(q.s - q.kind.l).toFixed(1)}..${(q.s + q.kind.l).toFixed(1)} y=${q.y}`);
        }
      }
    }
  const n = seeds * DAYS.length * UPSETS.length;
  rows.push({ zone: id, seconds: +(secs / n).toFixed(1), rows: +(steps / n).toFixed(1), obstacles: +(obs / n).toFixed(0), pickups: +(ticks / n).toFixed(0) });
}
console.table(rows);
console.log(`${runs} runs, ${bad} where the safe route was not safe`);
for (const [k, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${n}x ${k}`);
await vite.close();
process.exit(bad ? 1 : 0);
