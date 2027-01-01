// Watches the cat in every scene it is in, frame by frame, on a wide page and on a phone's: whether anything on it moves in
// steps instead of smoothly, whether a paw that is down stays where it is, and how much of its underside touches her, or
// what she is lying on, when it is on top of that.
//   node tools/playtest/cat.mjs
import { launch, open } from './browser.mjs';

const PAGES = [[640, 360], [402, 654]];
const SCENES = ['cat', 'paw', 'room', 'sleep'];
/**
 * What is too much. jolt: millimetres by which any part of it goes further in one frame than in the one before. held: times that any part of it stands
 * still for a frame or two in the middle of going somewhere, as it does if it is moved less often than the page is drawn. slip: millimetres a frame for a
 * paw that is down. And what is too little. touch: percent of what faces down that is within a centimetre of something.
 */
const LIMIT = { jolt: { cat: 35, paw: 15, room: 10, sleep: 3 }, held: 0, slip: 0.6, touch: 60 };

const watch = async (scene, [width, height]) => {
  const { browser, page, errors } = await launch({ width, height, mobile: width < height });
  try {
    await open(page, `http://localhost:5180/?manual&evening=${scene}`);
    const r = await page.evaluate(async (scene) => {
      const { Relief, corners } = await import('/src/game/relief.ts');
      const g = window.__game;
      const { cat } = g;
      const evening = g.cuts.evening;
      const V = g.hero.root.position.constructor;
      const name = (o) => [...g.assets.geo].find(([, v]) => v === o.geometry)?.[0] ?? '';
      // in bed the page is the bed, and down is away from us
      const facing = scene === 'sleep';
      let ground = null;
      const look = () => {
        const under = [g.hero.mesh];
        evening.set.traverse((o) => o.isMesh && /^(bed|pillow|sleep_(sheet|pillow|blanket))$/.test(name(o)) && under.push(o));
        const c = cat.root.position;
        ground = facing ? new Relief(under, c.x - 0.3, c.y - 0.3, c.x + 0.3, c.y + 0.3, 0.01, true) : new Relief(under, -0.6, -0.5, 1.1, 0.5);
      };
      const most = { jolt: [0], held: [0], slip: [0] };
      const worse = (what, v, t, who) => v > most[what][0] && (most[what] = [v, +t.toFixed(2), who]);
      const bones = cat.mesh.skeleton.bones;
      const trail = bones.map(() => []);
      const paws = cat.paws.map(() => null);
      let frames = 0;
      let lens = null;
      for (let i = 0; i < 400; i++) {
        g.update(1 / 60);
        if (!cat.root.parent) {
          if (frames) break;
          continue;
        }
        if (!ground) look();
        frames++;
        const t = frames / 60;
        // another shot starts from nothing
        const { cam } = g.rig;
        if (lens && lens.distanceTo(cam.position) > 0.05) trail.forEach((w) => (w.length = 0));
        lens = cam.position.clone();
        cat.root.updateMatrixWorld(true);
        const live = bones.filter((b) => b.name.startsWith('nap') === facing);
        for (const b of live) {
          const w = trail[bones.indexOf(b)];
          // the ends of it as well as where it is joined on
          // (an eye is not going anywhere when it shuts)
          w.unshift([0, b.name.startsWith('eye') ? 0 : 0.03].map((y) => new V(0, y, 0).applyMatrix4(b.matrix).applyMatrix4(cat.root.matrixWorld)));
          w.length = Math.min(w.length, 6);
          for (const e of [0, 1]) {
            if (w.length > 2) worse('jolt', 1000 * w[0][e].clone().addScaledVector(w[1][e], -2).add(w[2][e]).length(), t, b.name);
            if (w.length < 6) continue;
            const [a, b2, c, d, f] = [0, 1, 2, 3, 4].map((k) => w[k][e].clone().sub(w[k + 1][e]));
            const [next, last] = [a.length() > b2.length() ? a : b2, d.length() > f.length() ? d : f];
            const [p, q] = [next.length(), last.length()];
            if (Math.min(p, q) > 0.001 && c.length() < 0.2 * Math.min(p, q) && next.dot(last) > 0.5 * p * q) most.held = [most.held[0] + 1, +(t - 1 / 30).toFixed(2), b.name];
          }
        }
        if (scene === 'cat' || scene === 'room')
          cat.paws.forEach((p, n) => {
            const down = Math.abs(p.at.y - ground.at(p.at.x, p.at.z)) < 0.0003;
            if (down && paws[n]) worse('slip', 1000 * Math.hypot(p.at.x - paws[n].x, p.at.z - paws[n].z), t, 'paw ' + n);
            paws[n] = down ? p.at.clone() : null;
          });
        // when it has settled: what faces down, and how far that is from anything
        if ((scene === 'room' && frames === 84) || (facing && frames === 40)) {
          g.draw();
          const m = facing ? cat.nap : cat.mesh;
          const v = corners(m);
          const ix = m.geometry.index.array;
          const at = m.geometry.attributes.skinIndex;
          const skip = bones.map((b) => /head|ear|eye|tail|tip/.test(b.name));
          const [X, Y, Z] = facing ? [0, 2, 1] : [0, 1, 2];
          const gaps = [];
          for (let k = 0; k < ix.length; k += 3) {
            if (skip[at.getX(ix[k])]) continue;
            const [a, b, c] = [0, 1, 2].map((n) => new V(v[ix[k + n] * 3], v[ix[k + n] * 3 + 1], v[ix[k + n] * 3 + 2]));
            const mid = a.clone().add(b).add(c).divideScalar(3).toArray();
            const n = b.clone().sub(a).cross(c.clone().sub(a));
            const size = n.length() / 2;
            if (size < 1e-9 || n.toArray()[Y] / (2 * size) > -0.8) continue;
            gaps.push([1000 * (mid[Y] - ground.at(mid[X], mid[Z])), size, bones[at.getX(ix[k])].name]);
          }
          gaps.sort((p, q) => p[0] - q[0]);
          const all = gaps.reduce((s, q) => s + q[1], 0);
          const share = (k) => { let s = 0; for (const [d, w] of gaps) if ((s += w) >= k * all) return Math.round(d); };
          most.touch = { lowest: gaps.slice(0, 1).map((q) => q[2])[0], share: Math.round((100 * gaps.filter((q) => q[0] < 10).reduce((s, q) => s + q[1], 0)) / all), deepest: Math.round(gaps[0][0]), middle: share(0.5), most: share(0.95) };
        }
      }
      return { frames, ...most };
    }, scene);
    return { scene, page: `${width}x${height}`, ...r, errors: [...new Set(errors)].filter((e) => !/404|X3595/.test(e)) };
  } finally {
    await browser.close();
  }
};

const all = await Promise.all(SCENES.flatMap((s) => PAGES.map((p) => watch(s, p))));
const say = ([v, t, who]) => (v ? `${+v.toFixed(v < 10 ? 2 : 1)}  (${who} at ${t} s)` : '0');
console.table(Object.fromEntries(all.map((r) => [`${r.scene} ${r.page}`, { frames: r.frames, 'jolt mm': say(r.jolt), held: say(r.held), 'slip mm': say(r.slip), 'touches %': r.touch?.share ?? '-', 'air under it mm': r.touch ? `middle ${r.touch.middle}, most ${r.touch.most}, deepest ${r.touch.deepest} (${r.touch.lowest})` : '-' }])));
const bad = all.flatMap((r) => [
  ...['jolt', 'held', 'slip'].filter((k) => r[k][0] > (LIMIT[k][r.scene] ?? LIMIT[k])).map((k) => `${r.scene} ${r.page}: ${k} ${say(r[k])}`),
  ...(r.touch && r.touch.share < LIMIT.touch ? [`${r.scene} ${r.page}: only ${r.touch.share}% of its underside touches anything`] : []),
  ...(r.frames < 60 ? [`${r.scene} ${r.page}: there was no cat`] : []),
  ...r.errors.map((e) => `${r.scene} ${r.page}: ${e.slice(0, 200)}`),
]);
console.log(bad.length ? 'FAILED\n  ' + bad.join('\n  ') : 'The cat moves smoothly and lies on what it is on.');
process.exitCode = bad.length ? 1 : 0;
