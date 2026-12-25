// Plays in real time with the autopilot on, and reports how long frames take and where the hitches are.
//   node tools/playtest/speed.mjs "<query>" [seconds] [WxH]
import { launch, open } from './browser.mjs';

const [query = 'go&seed=5', seconds = '40', size = '1920x1080', base = 'http://localhost:5180/'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const { browser, page, errors } = await launch({ width, height, mobile: width < height });
try {
  await page.evaluateOnNewDocument(() => {
    // before the game starts, so nothing is missed
    const st = (window.__speed = { gaps: [], cpu: [], gpu: [], hitches: [], marks: [] });
    let last = 0;
    const tick = (t) => {
      const g = window.__game;
      if (g && !g.__timed) {
        g.__timed = true;
        const gl = g.pipe.renderer.getContext();
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const open = [];
        const update = g.update.bind(g), draw = g.draw.bind(g);
        let u = 0;
        g.update = (dt) => { const a = performance.now(); update(dt); u = performance.now() - a; };
        g.draw = () => {
          const a = performance.now();
          let q;
          if (ext && open.length < 8) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
          draw();
          if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(q); }
          const d = performance.now() - a;
          st.cpu.push(u + d);
          st.lastCpu = [u, d];
          while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) st.gpu.push(gl.getQueryParameter(open[0], gl.QUERY_RESULT) / 1e6), gl.deleteQuery(open.shift());
        };
        st.mem0 = { ...g.pipe.renderer.info.memory, programs: g.pipe.renderer.info.programs.length };
      }
      if (last && g?.__timed) {
        const d = t - last;
        st.gaps.push(d);
        if (d > 26) st.hitches.push(`${(t / 1000).toFixed(1)}s ${d.toFixed(0)}ms ${g.state}/${g.zone.id} s=${g.player.s.toFixed(0)} update=${st.lastCpu?.[0].toFixed(0)} draw=${st.lastCpu?.[1].toFixed(0)} programs=${g.pipe.renderer.info.programs.length}`);
      }
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await open(page, `${base}?auto&dev&${query}`);
  await new Promise((r) => setTimeout(r, +seconds * 1000));
  const r = await page.evaluate(() => {
    const s = window.__speed, g = window.__game;
    const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return +(b[Math.floor(p * (b.length - 1))] ?? 0).toFixed(1); };
    const row = (a) => ({ median: q(a, 0.5), p95: q(a, 0.95), p99: q(a, 0.99), worst: q(a, 1) });
    return {
      frames: s.gaps.length, table: { 'frame gap ms': row(s.gaps), 'cpu ms': row(s.cpu), 'gpu ms': row(s.gpu) }, hitches: s.hitches,
      mem: [s.mem0, { ...g.pipe.renderer.info.memory, programs: g.pipe.renderer.info.programs.length }], heap: Math.round(performance.memory.usedJSHeapSize / 1e6),
      end: `day ${g.day} ${g.state}/${g.zone.id} left=${g.left.toFixed(1)} hits=${g.hits} score=${Math.floor(g.scoreV)}`,
    };
  });
  console.log(query, size, `${r.frames} frames, ${(r.frames / +seconds).toFixed(1)} a second. Ended: ${r.end}`);
  console.table(r.table);
  console.log('renderer at start', JSON.stringify(r.mem[0]), 'at end', JSON.stringify(r.mem[1]), 'heap', r.heap, 'MB');
  console.log(`${r.hitches.length} frames over 26 ms`);
  for (const h of r.hitches.slice(0, 40)) console.log('  ' + h);
} finally {
  const seen = [...new Set(errors)].filter((e) => !/404/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 5));
  await browser.close();
}
