// Plays thousands of generated levels without a browser and fails if the safe route ever isn't: at an even pace,
// after a coffee and after running into something, both of which put her somewhere else than the generator expected.
//   node tools/playtest/levels.mjs [seeds per zone and day]
import { createServer } from 'vite';

// the renderer paints its brush textures as it loads; give it a canvas that ignores everything
const nothing = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === 'then' ? undefined : nothing), apply: () => nothing, set: () => true });
globalThis.document = { createElement: () => nothing };

const seeds = +(process.argv[2] ?? 40);
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const [{ buildLevel, drift }, { Player }, { Bot }, { contact }, { ZONES, ORDER }, days, { Rng }] = await Promise.all(
  ['Level', 'Player', 'Bot', 'collide', 'zones', 'days', '../core/math'].map((m) => vite.ssrLoadModule(m.startsWith('..') ? '/src/core/math.ts' : `/src/game/${m}.ts`)),
);
const stage = { place: (_n, s, x, o = {}) => ({ s, x, y: o.y ?? 0, inst: o.inst ?? [0, 0, 0, 0], hidden: false }) };
let runs = 0;
let bad = 0;
const rows = [];
const why = new Map();
const DAYS = [1, 2, 3, 5, 8, 12];
const UPSETS = ['', 'coffee', 'crash'];
for (const id of ORDER) {
  const z = ZONES[id];
  let obs = 0;
  let secs = 0;
  let ticks = 0;
  let steps = 0;
  for (const day of DAYS)
    for (let n = 0; n < seeds * UPSETS.length; n++) {
      const seed = 1 + Math.floor(n / UPSETS.length);
      const upset = UPSETS[n % UPSETS.length];
      const cruise = days.cruise(day) * z.pace;
      const level = buildLevel({ ...z, script: z.script?.(day) }, stage, new Rng(seed * 7919 + day), cruise, day, z.ground);
      const p = new Player();
      p.reset(z.spacing, cruise);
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
          else if (c === 'hit' && safe > 0) o.hit = true;
          else if (c === 'hit') {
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
      if (hit) {
        bad++;
        const k = `${id} day ${day}${upset && ` after a ${upset}`}: ${hit.name} (${hit.kind.way}) lane ${hit.lane}`;
        why.set(k, (why.get(k) ?? 0) + 1);
        if (process.argv.includes('-v')) {
          console.log(`${k}, seed ${seed}: hit at s=${p.s.toFixed(1)}, she is in lane ${p.lane} going ${p.speed.toFixed(1)} m/s; it spans ${(hit.s - hit.kind.l).toFixed(1)}..${(hit.s + hit.kind.l).toFixed(1)}, made at ${hit.s0.toFixed(1)}`);
          for (const q of level.path.filter((q) => Math.abs(q.s - p.s) < 45)) console.log(`    step s=${q.s.toFixed(1)} lane ${q.lane} open ${q.open.toFixed(1)} ${q.way ?? ''}`);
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
