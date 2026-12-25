// Plays whole games in fast-forward with bots that fluff some of their moves, to see how long players of
// each standard would last and what the clock says along the way.
//   node tools/playtest/days.mjs [games per standard] [most days]
import { launch, open } from './browser.mjs';

const [games = '4', most = '7'] = process.argv.slice(2);
const SLIPS = [0, 0.04, 0.08, 0.14, 0.22, 0.35];
const { browser, page, errors } = await launch({ width: 320, height: 180 });
const jobs = SLIPS.flatMap((slip) => Array.from({ length: +games }, (_, i) => ({ slip, seed: 11 + i * 17 })));
const done = [];
const play = async (p, { slip, seed }) => {
  await open(p, `http://localhost:5180/?manual&auto&seed=${seed}&slip=${slip}`);
  return p.evaluate(async (most) => {
    const g = window.__game;
    g.begin();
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
    return { days: g.days, day: g.day, t, score: g.scoreV, dist: g.dist, hits: g.hits, legs, slowest, where: g.zone.id };
  }, +most);
};
try {
  const pages = [page, ...(await Promise.all(Array.from({ length: 5 }, () => browser.newPage())))];
  await Promise.all(pages.map(async (p) => { for (let j; (j = jobs.shift()); ) done.push({ ...j, ...(await play(p, j)) }); }));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  console.table(SLIPS.map((slip) => {
    const r = done.filter((d) => d.slip === slip);
    const spare = (n) => { const v = r.map((d) => d.days.find((x) => x.day === n)?.spare).filter((x) => x != null); return v.length ? `${avg(v).toFixed(0)} (${v.length})` : ''; };
    return { 'moves fluffed': `${slip * 100}%`, 'days finished': r.map((d) => d.days.filter((x) => x.spare != null).length).sort().join(' '), 'minutes': (avg(r.map((d) => d.t)) / 60).toFixed(1), 'hits/min': (avg(r.map((d) => (d.hits / d.t) * 60))).toFixed(1), score: Math.round(avg(r.map((d) => d.score))), 'spare d1': spare(1), d2: spare(2), d3: spare(3), d4: spare(4), d5: spare(5), 'ended in': r.map((d) => d.where).join(' ') };
  }));
  const zones = {};
  for (const d of done.filter((x) => x.slip === 0)) for (const l of d.legs) (zones[l.zone] ??= []).push(l);
  console.log('Net seconds spent per leg by a perfect run, by day (negative means time gained):');
  console.table(Object.fromEntries(Object.entries(zones).map(([z, l]) => [z, Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => ['day ' + n, +avg(l.filter((x) => x.day === n).map((x) => x.took)).toFixed(1)]))])));
  console.log('perfect runs were hit', done.filter((d) => d.slip === 0).reduce((n, d) => n + d.hits, 0), 'times; slowest single update', Math.max(...done.map((d) => d.slowest)).toFixed(1), 'ms');
} finally {
  const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 5));
  await browser.close();
}
