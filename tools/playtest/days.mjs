// Plays whole games in fast-forward with bots that take time to think and fluff some of their moves, to see how
// long players of each standard would last and what the clock says along the way.
//   node tools/playtest/days.mjs [games per standard] [most days]
import { availableParallelism } from 'node:os';
import { launch, open } from './browser.mjs';

const [games = '8', most = '6'] = process.argv.slice(2);
/** Seconds to see what to do about the next thing, and the share of moves that go wrong all the same. */
const PLAYERS = {
  perfect: [0, 0],
  'old hand': [0.3, 0.03],
  regular: [0.45, 0.07],
  casual: [0.6, 0.12],
  beginner: [0.75, 0.2],
  'first go': [0.9, 0.3],
  // easy is one thing, but nobody should get to work by doing nothing
  asleep: [0, 1],
};
const { browser, page, errors } = await launch({ width: 320, height: 180 });
const jobs = Array.from({ length: +games }, (_, i) => Object.keys(PLAYERS).map((who) => ({ who, seed: 11 + i * 17 }))).flat();
const done = [];
const play = (p, { who, seed }) =>
  p.evaluate(async (most, seed, [think, slip]) => {
    const g = window.__game;
    Object.assign(g.bot, { think, slip });
    g.seed = seed;
    g.begin();
    // the last game may have ended here, and this one has only just been asked for
    g.update(1 / 60);
    const legs = [];
    let zone = '', day = 0, t = 0, left = 30, hits = 0, n = 0, slowest = 0;
    while (g.state !== 'late' && g.day <= most) {
      const a = performance.now();
      g.update(1 / 60);
      slowest = Math.max(slowest, performance.now() - a);
      t += 1 / 60;
      const now = g.state === 'run' ? g.zone.id : '';
      if (now !== zone || g.day !== day) {
        if (zone) legs.push({ day, zone, took: +(left - g.left).toFixed(1), hits: g.hits - hits });
        zone = now; day = g.day; left = g.left; hits = g.hits;
      }
      if (++n % 1200 === 0) await new Promise((r) => setTimeout(r));
      if (!Number.isFinite(g.left + g.player.s + g.scoreV)) throw new Error('NaN');
    }
    return { days: g.days.map((d) => ({ ...d })), day: g.day, t, score: g.scoreV, dist: g.dist, hits: g.hits, legs, slowest, where: g.zone.id };
  }, +most, seed, PLAYERS[who]);
try {
  // half the machine, so that whoever is using it can carry on
  const more = Math.min(12, availableParallelism() >> 1) - 1;
  const pages = [page, ...(await Promise.all(Array.from({ length: Math.max(1, more) }, () => browser.newPage())))];
  await Promise.all(pages.map(async (p) => {
    await open(p, 'http://localhost:5180/?manual&auto');
    for (let j; (j = jobs.shift()); ) done.push({ ...j, ...(await play(p, j)) });
  }));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const each = Array.from({ length: +most }, (_, i) => i + 1);
  console.log(`Of ${games} games: how many got to the end of each day, and with how many seconds to spare.`);
  console.table(Object.fromEntries(Object.entries(PLAYERS).map(([who, [think, slip]]) => {
    const r = done.filter((d) => d.who === who);
    const first = r.flatMap((d) => d.legs.filter((l) => l.day === 1));
    const reached = (n) => { const v = r.map((d) => d.days.find((x) => x.day === n)?.spare).filter((x) => x != null); return v.length ? `${v.length} (${avg(v).toFixed(0)})` : '-'; };
    return [who, { thinks: `${think} s`, fluffs: `${Math.round(slip * 100)}%`, minutes: +(avg(r.map((d) => d.t)) / 60).toFixed(1), 'hits on day 1': +(first.reduce((n, l) => n + l.hits, 0) / r.length).toFixed(1), ...Object.fromEntries(each.map((n) => [`day ${n}`, reached(n)])) }];
  })));
  const zones = {};
  for (const d of done.filter((x) => x.who === 'perfect')) for (const l of d.legs) (zones[l.zone] ??= []).push(l);
  console.log('Net seconds spent per leg by a perfect run, by day (negative means time gained):');
  console.table(Object.fromEntries(Object.entries(zones).map(([z, l]) => [z, Object.fromEntries(each.map((n) => ['day ' + n, +avg(l.filter((x) => x.day === n).map((x) => x.took)).toFixed(1)]))])));
  console.log('perfect runs were hit', done.filter((d) => d.who === 'perfect').reduce((n, d) => n + d.hits, 0), 'times; slowest single update', Math.max(...done.map((d) => d.slowest)).toFixed(1), 'ms');
} finally {
  const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 5));
  await browser.close();
}
