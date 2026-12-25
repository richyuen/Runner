// Plays the first day doing nothing but what the hints say, a moment after they say it, to see whether they can be trusted.
//   node tools/playtest/hints.mjs [seeds]
import { launch, open } from './browser.mjs';

const seeds = +(process.argv[2] ?? 12);
const ZONES = ['street', 'bike', 'bus', 'station', 'train', 'office'];
/** Seconds from seeing a hint light up to doing it. */
const DELAYS = [0.2, 0.35, 0.5];
const { browser, page, errors } = await launch({ width: 320, height: 180 });
const jobs = ZONES.flatMap((zone) => DELAYS.flatMap((delay) => Array.from({ length: seeds }, (_, i) => ({ zone, delay, seed: 5 + i * 29 }))));
const done = [];
const play = ({ zone, delay, seed }) => {
  const g = window.__game;
  g.seed = seed;
  g.rush = 0;
  g.warp(zone, 1, false);
  const hits = [];
  const was = Object.getPrototypeOf(g).hit;
  g.hit = function (o, side) {
    hits.push(`${o.name}${side ? ' from the side' : ''}, told "${told || 'nothing'}" ${(since / 60).toFixed(2)} s before`);
    return was.call(this, o, side);
  };
  let told = '';
  let since = 0;
  let acted = false;
  let slow = 0;
  let n = 0;
  for (; n < 60 * 60; n++) {
    g.update(1 / 60);
    if (g.zone.id !== zone || g.state === 'late' || g.player.s >= g.level.length) break;
    g.left = 30;
    // never let her graduate, or there would be nothing left to test
    for (const k of Object.keys(g.learned)) g.learned[k] = Math.min(1, g.learned[k]);
    if (g.gdt < 1 / 60 / 4) slow++;
    const now = g.hud.hinted;
    if (now !== told) {
      told = now;
      since = 0;
      acted = false;
    } else since++;
    if (told.endsWith('true') && !acted && since / 60 >= delay) {
      acted = true;
      g.act(told.replace('true', ''));
    }
  }
  delete g.hit;
  return { hits, slow: slow / 60, secs: n / 60 };
};
try {
  const pages = [page, ...(await Promise.all(Array.from({ length: 5 }, () => browser.newPage())))];
  await Promise.all(pages.map(async (p) => {
    await open(p, 'http://localhost:5180/?manual');
    for (let j; (j = jobs.shift()); ) done.push({ ...j, ...(await p.evaluate(play, j)) });
  }));
  const of = (zone, delay) => done.filter((d) => d.zone === zone && d.delay === delay);
  console.log(`Times hit on the way through each zone, over ${seeds} runs, by someone who takes this long to do as the hint says:`);
  console.table(Object.fromEntries(ZONES.map((z) => [z, Object.fromEntries(DELAYS.map((d) => [`${d} s`, of(z, d).reduce((n, r) => n + r.hits.length, 0)]))])));
  const why = new Map();
  for (const d of done) for (const h of d.hits) why.set(`${d.zone}, ${d.delay} s: ${h}`, (why.get(`${d.zone}, ${d.delay} s: ${h}`) ?? 0) + 1);
  for (const [k, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${n}x ${k}`);
  process.exitCode = why.size ? 1 : 0;
} finally {
  const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 5));
  await browser.close();
}
