import type { Rng } from '../core/math';
import type { Stage } from './Stage';

const FACADES = ['facade_a', 'facade_b', 'facade_c', 'facade_d'] as const;

/** The estate: walk-ups either side, bare trees, cables, and everyone's bicycle. */
export function streetScenery(st: Stage, rng: Rng, len: number) {
  const end = len + 220;
  // ground
  for (let s = -21; s < end; s += 14) st.place(rng.chance(0.5) ? 'ground_a' : 'ground_b', s, 0, { ry: rng.chance(0.5) ? Math.PI : 0 }, 'ground');
  // building lines
  for (const side of [1, -1]) {
    let s = -20 + (side > 0 ? 0 : 5);
    let last = '';
    while (s < end) {
      if (rng.chance(0.16)) {
        st.place('gap', s + 3, side * 6.9, { ry: side > 0 ? 0 : Math.PI });
        s += 6;
        continue;
      }
      let f = rng.pick(FACADES) as string;
      if (f === last) f = rng.pick(FACADES);
      last = f;
      st.place(f, s + 7, side * 7.4, { ry: side > 0 ? 0 : Math.PI });
      s += 14.05;
    }
    // towers looming behind
    for (let t = 10; t < end; t += rng.range(26, 44)) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', t, side * rng.range(30, 52), { ry: rng.chance(0.5) ? Math.PI / 2 : 0 });
    // kerbside
    let k = -14 + (side > 0 ? 0 : 4);
    while (k < end) {
      const kind = rng.weighted([['tree', 5], ['bikes', 4], ['pole', 2], ['bins', 1], ['rack', 1], ['shelter', 0.7]] as const);
      if (kind === 'tree') st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', k, side * 4.75, { ry: rng.range(0, 6.28), scale: rng.range(0.9, 1.2), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
      else if (kind === 'bikes') {
        st.place('bike_row', k, side * 4.9, { ry: side > 0 ? 0 : Math.PI });
        k += 2;
      } else if (kind === 'pole') st.place('lamp', k, side * 4.35, { ry: side > 0 ? 0 : Math.PI });
      else if (kind === 'bins') st.place('bins', k, side * 5.4, { ry: rng.range(-0.2, 0.2) });
      else if (kind === 'rack') st.place('rack', k, side * 4.7);
      else {
        st.place('shelter', k + 1, side * 5.2, { ry: side > 0 ? 0 : Math.PI });
        k += 4;
      }
      k += rng.range(3.2, 6.5);
    }
    // cables
    for (let w = -28; w < end; w += 28) {
      st.place('pole', w - 14, side * 6.2, { ry: 0 });
      st.place('wires', w, side * 6.2, {}, 'wire');
    }
  }
  for (let s = 12; s < end; s += rng.range(16, 40)) st.place('span', s, 0, { ry: rng.range(-0.3, 0.3) }, 'wire');
  for (let s = 5; s < end; s += rng.range(9, 26)) st.place('puddle_a', s, rng.range(-3, 3), { ry: rng.range(0, 6.28), scale: rng.range(0.6, 1.25) }, 'ground');
}
