import type { Rng } from '../core/math';
import { FACADES, SITTING, STANDING, type Stair, who } from './scenery';
import type { Stage } from './Stage';

/**
 * The same places seen square on, from the right. Each is a backdrop, a floor that runs out towards the camera, and now
 * and then something black in front that is gone before you know what it was.
 */
const HALF = Math.PI / 2;
/** How far to the right of her those black things stand: so near the camera that they run off the page at both ends, whatever its shape. */
const NOSE = 18.9;

/** The estate from across the road: one long elevation, everyone's bicycles, and last night's rain. */
export function streetSide(st: Stage, rng: Rng, len: number) {
  const from = -56;
  const to = len + 80;
  for (let s = from; s < to; s += 14) st.place(rng.chance(0.5) ? 's_road_a' : 's_road_b', s, 0, {}, 'ground');
  let last = '';
  for (let s = from; s < to; ) {
    if (rng.chance(0.14) && last !== 'gap') {
      last = 'gap';
      st.place('gap', s + 3, -6.9, { ry: Math.PI });
      st.place(rng.pick(FACADES), s + 3, -31, { ry: Math.PI });
      s += 6;
      continue;
    }
    let f = rng.pick(FACADES) as string;
    while (f === last) f = rng.pick(FACADES);
    last = f;
    st.place(f, s + 7, -7.4, { ry: Math.PI });
    s += 14.05;
  }
  for (let s = from; s < to + 40; s += rng.range(18, 34)) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', s, -rng.range(34, 52), { ry: rng.chance(0.5) ? HALF : 0 });
  for (let s = from; s < to; s += 28) {
    st.place('pole', s - 14, -6.2, {});
    st.place('wires', s, -6.2, {}, 'wire');
  }
  // the pavement
  for (let s = from; s < to; ) {
    const kind = rng.weighted([['tree', 5], ['bikes', 4], ['folk', 3], ['lamp', 1.5], ['bins', 1]] as const);
    if (kind === 'tree') st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', s, -4.75, { ry: rng.range(0, 6.28), scale: rng.range(0.95, 1.25), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
    else if (kind === 'bikes') {
      for (let i = rng.int(1, 3); i > 0; i--, s += 4.1) st.place('s_bikes_lo', s + 2, -6.2, { y: 0.14 });
    } else if (kind === 'folk')
      for (let i = rng.int(1, 3); i > 0; i--) st.place(rng.pick(['p1', 'p2', 'p3', 'walk1a', 'walk2b', 'p6']), s + rng.range(-1, 1), -rng.range(4.7, 6.2), { y: 0.14, ry: rng.pick([HALF, -HALF, 0.4]) + rng.range(-0.7, 0.7), inst: who(rng, 0) }, 'crowd');
    else if (kind === 'lamp') st.place('lamp', s, -4.35, { ry: Math.PI });
    else st.place('bins', s, -5.6, { y: 0.14, ry: rng.range(-0.2, 0.2) });
    s += rng.range(3.4, 6.5);
  }
  for (let s = from; s < to; s += rng.range(4, 11)) st.place(rng.chance(0.5) ? 's_pool_a' : 's_pool_b', s, rng.range(1.4, 13), { ry: rng.range(-0.3, 0.3) + (rng.chance(0.5) ? Math.PI : 0), scale: rng.range(0.6, 1.2) }, 'ground');
  for (let s = rng.range(20, 40); s < to; s += rng.range(55, 95)) st.place('s_zebra', s, 0, {}, 'ground');
  for (let s = rng.range(26, 40); s < len - 20; s += rng.range(38, 66)) st.place('s_trunk', s, NOSE, { scale: 0.36 });
}

/** One tall white wall: the ticket hall, a flight of stairs in section, and the platform. */
export function stationSide(st: Stage, rng: Rng, len: number, stair: Stair, gates: number) {
  const foot = stair.at + stair.run;
  const folk = (s: number, x: number, y: number) => st.place(rng.pick(STANDING), s, x, { y, ry: HALF + rng.range(-1, 1), inst: who(rng, 0, 0.12) }, 'crowd');
  let n = 0;
  for (let c = stair.at - 6; c > -48; c -= 12, n++) {
    st.place(n % 2 ? 's_hall_b' : 's_hall_a', c, 0, {}, 'solid');
    for (let i = rng.int(1, 3); i > 0; i--) folk(c + rng.range(-6, 0.6), rng.range(-4.6, -3.2), 0);
  }
  // the rest of the row she jumps over
  for (const x of [-2.2, -4.2]) st.place('gate', gates, x);
  st.place('s_stairs', stair.at, 0);
  for (const c of [stair.at - 6, stair.at - 18]) st.place('s_under', c, 0);
  n = 0;
  for (let c = foot + 6; c < len + 70; c += 12, n++) {
    st.place(n % 2 ? 's_plat_b' : 's_plat_a', c, 0, { y: -stair.drop }, 'solid');
    for (let i = rng.int(1, 3); i > 0; i--) folk(c + rng.range(-5, 5), rng.range(-1.25, -0.95), -stair.drop);
  }
  // a broad one, and sometimes a thin one after it
  for (let c = -60; c < len + 70; c += rng.range(27, 40)) {
    st.place('s_slant', c, 0, {}, 'unseen');
    if (rng.chance(0.6)) st.place('s_sliver', c + rng.range(8.5, 11), 0, {}, 'unseen');
  }
  for (let s = 20; s < len - 16; s += rng.range(24, 44)) if (s < stair.at - 6 || s > foot + 6) st.place('s_wipe', s, NOSE, { y: s > foot ? -stair.drop : 0, scale: 0.6 });
}

/** How far it is from one floor to the next, and from hers. */
const STOREY = 3.5;
const OWN = 5.4;

/** The tower with its front off. Hers is one floor of many, and nobody on the others looks up. */
export function officeSide(st: Stage, rng: Rng, len: number) {
  for (let c = -36; c < len + 60; c += 12) {
    st.place('s_own', c, 0);
    for (const f of [-2, -1, 1, 2, 3]) st.place(rng.weighted([['s_storey_a', 5], ['s_storey_b', 5], ['s_rally', 1], ['s_dark', 1.4]] as const), c, 0, { y: f > 0 ? OWN + (f - 1) * STOREY : f * STOREY });
    st.place('column', c + 6, -7.1, { sy: (OWN - 0.42) / 3 });
    for (const y of [-4, 0, 4])
      for (const x of [5.4, 8.9]) {
        const far = x > 6;
        st.place(`pod_${rng.chance(0.5) ? 'a' : 'b'}${far ? '_lo' : ''}`, c + y, -x);
        for (const d of [-1.12, 1.12]) if (rng.chance(far ? 0.6 : 0.85)) st.place(rng.pick(SITTING) + (far ? '_lo' : ''), c + y + d, -x + rng.range(-0.8, 0.8), { y: 0.04, ry: d > 0 ? 0 : Math.PI, inst: who(rng, 0) }, 'crowd');
      }
    if (rng.chance(0.5)) st.place(rng.pick(STANDING), c + rng.range(-5, 5), -rng.range(2.2, 3), { ry: HALF + rng.range(-1, 1), inst: who(rng, 0) }, 'crowd');
  }
}
