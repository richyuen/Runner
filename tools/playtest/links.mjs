// Checks what happens between one leg and the next: how long it takes, that she is in the picture for nearly all of it, that
// a key gets you out of it at any moment but the very first, that the next leg begins the same either way, and that where
// there is no cut between the two, nothing jumps.
//   node tools/playtest/links.mjs [days]
import { launch, open } from './browser.mjs';

const [days = '4'] = process.argv.slice(2);
const LINKS = [['street', 'bike'], ['bike', 'bus'], ['bus', 'station'], ['station', 'train'], ['train', 'office'], ['office', 'clock']];
const PAGES = [[320, 180], [201, 327]];
const BEAT = 60 / 184;
// how much of a link may go by without her in it, in seconds: a bicycle is taken, and a card put in, by nothing but her hand
const WITHOUT = { 'street → bike': 0.75, 'office → clock': 0.7 };

const table = {};
const wrong = [];
await Promise.all(PAGES.flatMap((size) => [0, 1, 2].map((k) => [size, k])).map(async ([size, k]) => {
  const { browser, page, errors } = await launch({ width: size[0], height: size[1] });
  try {
    await open(page, 'http://localhost:5180/?manual&auto&evening=none');
    // what these scenes are made of comes later than the rest
    await page.waitForFunction(() => window.__game.assets.has('hq'), { timeout: 30000 });
    const jobs = LINKS.flatMap(([a, b]) => Array.from({ length: +days }, (_, d) => [a, b, d + 1])).filter((_, i) => i % 3 === k);
    for (const [from, to, day] of jobs) {
      const r = await page.evaluate(async ({ from, to, day }) => {
        const { U } = await import('/src/render/uniforms.ts');
        const { FX } = await import('/src/render/Pipeline.ts');
        const g = window.__game;
        const h = g.hero;
        const { cam } = g.rig;
        const step = () => g.update(1 / 60);
        // everything a scene might have touched and not put back, and by how much it may be off
        const state = () => ({
          zone: g.zone.id, state: g.state, staged: g.staged, clip: h.clip, span: FX.span, props: g.cuts.set.children.length, parked: g.parked.length,
          seen: [h.root, h.scarf.mesh, g.bike.root, g.stage.root, g.outside.root].map((o) => +o.visible).join(''),
          buses: g.vehicles.map((v) => +!!v.hidden).join(),
          her: [[...h.root.position.toArray(), ...h.root.rotation.toArray().slice(0, 3), ...h.body.rotation.toArray().slice(0, 3), h.root.scale.x], 0.01],
          // it is held in the hand
          camera: [cam.position.toArray(), 0.25],
          view: [[...cam.quaternion.toArray(), cam.fov / 50], 0.02],
          light: [[U.uHorizon, U.uZenith, U.uSunGlow, U.uFog, U.uSunDir, U.uBend, U.uSway, U.uGlow].flatMap((u) => (u.value.toArray ? u.value.toArray() : [u.value])), 0.02],
          shutter: [[FX.shutter], 0.001],
        });
        const begin = (id) => {
          g.cuts.strike();
          g.seed = 11;
          g.warp(id, day);
          step();
        };
        const last = () => {
          begin(from);
          g.days.length = 0;
          g.left = 20;
          g.player.s = g.level.length - 25;
          g.rig.cut();
          for (let i = 0; i < 600 && g.state !== 'cut'; i++) step();
          return g.state === 'cut';
        };
        const out = { frames: 0, jump: 0, turn: 0, without: 0, bad: [] };
        // the last one is over when her card is in
        const clock = to === 'clock';
        const on = () => (clock ? !g.days.length : g.state === 'cut');
        // as if she had started there
        begin(clock ? from : to);
        const cold = state();
        const differs = (how, but = []) => {
          const now = state();
          for (const [key, was] of Object.entries(cold)) {
            if (but.includes(key)) continue;
            const is = now[key];
            const off = Array.isArray(was) ? Math.max(...was[0].map((v, i) => Math.abs(v - is[0][i]))) > was[1] : is !== was;
            if (off) out.bad.push(`${how}: ${key} is ${JSON.stringify(is)} and should be ${JSON.stringify(was)}`.replace(/(\d\.\d{3})\d+/g, '$1'));
          }
        };
        if (!last()) return { ...out, bad: ['the leg never ended'] };
        // once from beginning to end, and drawn now and then
        const at = [], turn = [], her = [];
        const point = h.root.position.clone();
        const spare = g.left;
        while (on() && out.frames < 600) {
          step();
          out.frames++;
          if (out.frames % 5 === 0) g.draw();
          at.unshift(cam.position.clone());
          turn.unshift(cam.quaternion.clone());
          her.unshift(h.root.position.clone());
          if (!on()) break;
          // is any of her on the page?
          cam.updateMatrixWorld();
          const seen = h.root.visible && [0.2, 0.9, 1.6].some((y) => {
            point.copy(h.root.position).y += y;
            point.project(cam);
            return point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
          });
          if (!seen) out.without += 1 / 60;
        }
        // the last step of the scene against the first of the leg, where one runs into the other
        if (to === 'bike') {
          step();
          at.unshift(cam.position.clone());
          turn.unshift(cam.quaternion.clone());
          her.unshift(h.root.position.clone());
          for (let i = 0; i < 2; i++) {
            for (const q of [at, her]) out.jump = Math.max(out.jump, q[i].clone().addScaledVector(q[i + 1], -2).add(q[i + 2]).length());
            out.turn = Math.max(out.turn, (Math.abs(turn[i].angleTo(turn[i + 1]) - turn[i + 1].angleTo(turn[i + 2])) * 180) / Math.PI);
          }
          if (out.jump > 0.05 || out.turn > 1) out.bad.push(`a jump of ${out.jump.toFixed(2)} m and ${out.turn.toFixed(1)}° as the leg begins`);
        } else if (!clock) differs('played');
        if (g.left < spare - 0.2) out.bad.push(`it took ${(spare - g.left).toFixed(2)} s off the clock`);
        // and then cut short, earlier and earlier
        const card = 40;
        for (let n = out.frames - (clock ? card : 3); n > 22 && out.bad.length < 5; n -= 11) {
          last();
          for (let i = 0; i < n; i++) step();
          if (!on()) { out.bad.push(`over after ${n} frames`); continue; }
          g.act('up');
          step();
          // she still has to put her card in
          for (let i = 0; clock && i < card; i++) step();
          if (on()) { out.bad.push(`a key after ${n} frames did nothing`); continue; }
          if (!clock) differs(`skipped after ${n}`);
        }
        // a jump that comes a moment too late is not a wish to see less
        last();
        for (let i = 0; i < 8; i++) step();
        g.act('up');
        for (let i = 0; i < 12; i++) step();
        if (!on()) out.bad.push('a late jump skipped it');
        return out;
      }, { from, to, day });
      const name = `${from} → ${to}`;
      const row = (table[name] ??= {});
      row[`day ${day}, s`] = +(r.frames / 60).toFixed(2);
      row[`beats ${day}`] = +(r.frames / 60 / BEAT).toFixed(1);
      row['without her s'] = Math.max(row['without her s'] ?? 0, +r.without.toFixed(2));
      if (to === 'bike') {
        row['jump m'] = Math.max(row['jump m'] ?? 0, +r.jump.toFixed(3));
        row['turn °'] = Math.max(row['turn °'] ?? 0, +r.turn.toFixed(2));
      }
      if (r.without > (WITHOUT[name] ?? 0.2)) r.bad.unshift(`she is out of the picture for ${r.without.toFixed(2)} s`);
      for (const b of r.bad.slice(0, 5)) wrong.push(`${name}, day ${day}, ${size.join('x')}: ${b}`);
    }
  } catch (e) {
    wrong.push(`${size.join('x')}: ${e.message.split('\n')[0]}`);
  } finally {
    for (const e of new Set(errors)) if (!/404|X3595/.test(e)) wrong.push(e.slice(0, 300));
    await browser.close();
  }
}));
console.table(Object.fromEntries(LINKS.map(([a, b]) => [`${a} → ${b}`, table[`${a} → ${b}`]])));
console.log(wrong.length ? 'WRONG\n  ' + [...new Set(wrong)].slice(0, 40).join('\n  ') : 'Every link works, and can be skipped at any time.');
process.exitCode = wrong.length ? 1 : 0;
