import type { Rng } from '../core/math';
import type { Placed, Stage } from './Stage';

const FACADES = ['facade_a', 'facade_b', 'facade_c', 'facade_d'] as const;
export const STANDING = ['p1', 'p2', 'p3', 'p5', 'p6', 'p8'] as const;
const HOLDING = ['p4', 'p7'] as const;
const SITTING = ['sit1', 'sit2', 'sit3'] as const;
const HALF = Math.PI / 2;

/** Instance data for a person: a wardrobe seed, how much they sway, how far they recede. */
const who = (rng: Rng, sway = 1, dark = 0): [number, number, number, number] => [rng.next() * 0.99, sway, rng.range(0, 0.15) + dark, 0];

/** The estate: walk-ups either side, bare trees, cables, and everyone's bicycle. */
export function streetScenery(st: Stage, rng: Rng, len: number, o: { ground?: boolean; back?: number; ahead?: number } = {}) {
  const end = len + (o.ahead ?? 200);
  const start = -(o.back ?? 91);
  for (let s = start; s < end; s += 14) st.place(rng.chance(0.5) ? 'ground_a' : 'ground_b', s, 0, { ry: rng.chance(0.5) ? Math.PI : 0 }, 'ground');
  for (const side of [1, -1]) {
    let s = start + 1 + (side > 0 ? 0 : 5);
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
    for (let t = 10; t < end; t += rng.range(26, 44)) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', t, side * rng.range(30, 52), { ry: rng.chance(0.5) ? HALF : 0 });
    // kerbside
    let k = start + 7 + (side > 0 ? 0 : 4);
    while (k < end) {
      const kind = rng.weighted([['tree', 5], ['bikes', 3], ['pole', 2], ['folk', 2.6], ['bins', 1], ['rack', 1], ['shelter', 0.7]] as const);
      if (kind === 'tree') st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', k, side * 4.75, { ry: rng.range(0, 6.28), scale: rng.range(0.9, 1.2), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
      else if (kind === 'bikes') {
        st.place('bike_row', k, side * 4.9, { ry: side > 0 ? 0 : Math.PI });
        k += 2;
      } else if (kind === 'pole') st.place('lamp', k, side * 4.35, { ry: side > 0 ? 0 : Math.PI });
      else if (kind === 'bins') st.place('bins', k, side * 5.4, { ry: rng.range(-0.2, 0.2) });
      else if (kind === 'rack') st.place('rack', k, side * 4.7);
      else if (kind === 'folk')
        for (let i = rng.int(1, 3); i > 0; i--) st.place(rng.pick(['p1', 'p2', 'p3', 'walk1a', 'walk2b', 'p6']), k + rng.range(-1, 1), side * rng.range(4.9, 6.4), { y: 0.14, ry: rng.range(0, 6.28), inst: who(rng, 0) }, 'crowd');
      else {
        st.place('shelter', k + 1, side * 5.2, { ry: side > 0 ? 0 : Math.PI });
        k += 4;
      }
      k += rng.range(3.2, 6.5);
    }
    for (let w = -28; w < end; w += 28) {
      st.place('pole', w - 14, side * 6.2, { ry: 0 });
      st.place('wires', w, side * 6.2, {}, 'wire');
    }
  }
  for (let s = 12; s < end; s += rng.range(16, 40)) st.place('span', s, 0, { ry: rng.range(-0.3, 0.3) }, 'wire');
  for (let s = 5; s < end; s += rng.range(9, 26)) st.place('puddle_a', s, rng.range(-3, 3), { ry: rng.range(0, 6.28), scale: rng.range(0.6, 1.25) }, 'ground');
  for (let s = 26; s < end; s += rng.range(60, 110)) st.place('crossing', s, 0, {}, 'ground');
}

/** Straps along a rail, free to swing. */
function straps(st: Stage, rng: Rng, from: number, to: number, x: number, y: number, step: number) {
  for (let s = from; s < to; s += step) st.place('strap', s, x, { y, ry: HALF + rng.range(-0.3, 0.3), inst: [rng.next() * 0.99, -1, 0, 3] }, 'wind');
}

/** A bendy bus with no visible end to it. */
export function busScenery(st: Stage, rng: Rng, len: number) {
  for (let c = -57; c < len + 80; c += 6) {
    st.place('busin', c, 0);
    for (const side of [1, -1]) {
      for (const y of [-2.35, -1.35, 0.65, 1.65]) if (rng.chance(0.72)) st.place(rng.pick(SITTING), c + y, side * 2.3, { ry: rng.range(-0.25, 0.25), inst: who(rng, 0.6) }, 'crowd');
      for (const y of [-0.45, 2.45]) if (rng.chance(0.5)) st.place(rng.pick(HOLDING), c + y, side * 2.16, { ry: -side * HALF + rng.range(-0.5, 0.5), inst: who(rng) }, 'crowd');
      straps(st, rng, c - 3, c + 3, side * 0.85, 2.0, 0.6);
    }
  }
}

/** What goes past the bus windows. */
export function busOutside(st: Stage, rng: Rng, len: number) {
  streetScenery(st, rng, len, { back: 35, ahead: 90 });
}

/** Metro carriages, joined end to end. */
export function trainScenery(st: Stage, rng: Rng, len: number) {
  for (let c0 = -57.3; c0 < len + 72; c0 += 19.1) {
    st.place('gangway', c0 + 18.55, 0);
    for (let i = 0; i < 3; i++) {
      const c = c0 + 3 + i * 6;
      st.place('car', c, 0);
      for (const side of [1, -1]) {
        for (const y of [-2.62, -2.16, -1.70, -1.24, 1.24, 1.70, 2.16, 2.62])
          if (rng.chance(0.8)) st.place(rng.pick(SITTING), c + y, side * 2.56, { ry: side * HALF + rng.range(-0.16, 0.16), inst: who(rng, 0.7) }, 'crowd');
        for (const y of [-0.45, 0.4]) if (rng.chance(0.75)) st.place(rng.chance(0.5) ? rng.pick(HOLDING) : rng.pick(STANDING), c + y, side * rng.range(2.2, 2.5), { ry: rng.range(0, 6.28), inst: who(rng) }, 'crowd');
        straps(st, rng, c - 3, c + 3, side * 0.78, 2.1, 0.55);
      }
    }
  }
}

/** The line runs above the rooftops here. */
export function trainOutside(st: Stage, rng: Rng, len: number) {
  const end = len + 220;
  for (const side of [1, -1]) {
    for (let s = -60; s < end; s += rng.range(19, 25)) {
      st.place('slab', s, side * rng.range(34, 42), { y: -15 });
      if (rng.chance(0.7)) st.place('slab', s + 8, side * rng.range(74, 92), { y: -14, sy: rng.range(1, 1.5) });
    }
    for (let s = -40; s < end; s += rng.range(30, 60)) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', s, side * rng.range(58, 110), { y: -16, ry: rng.chance(0.5) ? HALF : 0 });
    for (let s = -40; s < end; s += 11) st.place('pole', s, side * 4.4, { y: -4, ry: HALF });
  }
}

export interface Stair {
  at: number;
  run: number;
  drop: number;
}

/** Ticket hall, one flight down, then the platform. */
export function stationScenery(st: Stage, rng: Rng, len: number, stair: Stair) {
  const hall = (c: number, y: number, lower: boolean) => {
    st.place('platform', c, 0, { y }, 'solid');
    st.place('louvre', c, 0, { y }, 'unseen');
    st.place('pillar', c - 6, 4.15, { y });
    st.place('pillar', c, 4.15, { y });
    const n = lower ? rng.int(5, 8) : rng.int(2, 4);
    for (let i = 0; i < n; i++) st.place(rng.pick(STANDING), c + rng.range(-6, 6), rng.range(4.7, 6.1), { y, ry: HALF + rng.range(-0.8, 0.8), inst: who(rng, 0) }, 'crowd');
    if (rng.chance(0.6)) st.place(rng.pick(SITTING), c + rng.range(-0.8, 0.8), 6.1, { y, ry: HALF, inst: who(rng, 0) }, 'crowd');
    if (lower) for (let i = rng.int(1, 3); i > 0; i--) st.place(rng.pick(STANDING), c + rng.range(-6, 6), rng.range(-4.15, -3.6), { y, ry: HALF + rng.range(-0.4, 0.4), inst: who(rng, 0) }, 'crowd');
  };
  for (let c = -54; c + 6 <= stair.at + 0.01; c += 12) hall(c, 0, false);
  st.place('bulkhead', stair.at, 0);
  st.place('stairs', stair.at, 0);
  st.place('louvre', stair.at + stair.run / 2, 0, {}, 'unseen');
  let k = 0;
  for (let c = stair.at + stair.run + 6; c < len + 110; c += 12, k++) {
    hall(c, -stair.drop, true);
    st.place(k % 2 ? 'sign_exit' : 'sign_line', c + 3, 0, { y: -stair.drop + 2.42 });
  }
  st.place('sign_line', 12, 0, { y: 2.42 });
}

/** Open plan, forever. */
export function officeScenery(st: Stage, rng: Rng, len: number) {
  for (let c = -60; c < len + 100; c += 12) {
    st.place('off_floor', c, 0, {}, 'solid');
    st.place('off_window', c, 0);
    st.place('off_shade', c, 0, {}, 'unseen');
    st.place('off_wall', c, 0);
    st.place('column', c + 4, -3.75);
    st.place('column', c - 2, 3.75);
    for (const side of [1, -1])
      for (const y of [-4, 0, 4]) {
        for (const x of [5.15, 8.85]) {
          if (side > 0 && x > 6 && rng.chance(0.25)) continue;
          const flip = side > 0;
          st.place(rng.chance(0.5) ? 'pod_a' : 'pod_b', c + y, side * x, { ry: flip ? Math.PI : 0 });
          for (const d of [-1.12, 1.12]) if (rng.chance(x < 6 ? 0.8 : 0.5)) st.place(rng.pick(SITTING), c + y + d, side * x + rng.range(-0.9, 0.9), { y: 0.04, ry: d > 0 ? 0 : Math.PI, inst: who(rng, 0) }, 'crowd');
        }
        if (rng.chance(0.16)) st.place(rng.pick(STANDING), c + y + 1.9, side * rng.range(3.4, 4.6), { ry: rng.range(0, 6.28), inst: who(rng, 0) }, 'crowd');
      }
  }
}

/** How far ahead the street in front of the title lies, and the block that stands behind it. */
export const TITLE = { street: 50, first: 67, step: 26, letters: 3 };

/** The endless estate the title stands in, seen from above. Returns the traffic, which runs left to right. */
export function titleScenery(st: Stage, rng: Rng): Placed[] {
  const BLOCKS = ['estate_a', 'estate_b', 'estate_c'] as const;
  // the street at the bottom of the picture
  for (let x = -126; x <= 126; x += 14) {
    st.place(rng.chance(0.5) ? 'ground_a' : 'ground_b', TITLE.street, x, { ry: HALF }, 'ground');
    st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', TITLE.street + 5, x + rng.range(-3, 3), { ry: rng.range(0, 6.28), scale: rng.range(0.9, 1.2), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
    if (x % 28 === 0) st.place('lamp', TITLE.street + 4.4, x + 7, { ry: HALF });
  }
  for (let r = 0; r < 17; r++) {
    const s = TITLE.first + r * TITLE.step;
    // further out than this nobody can tell one block from another
    const far = r > 8;
    const half = 60 + r * 24;
    let x = -half - rng.range(0, 40);
    while (x < half) {
      const name = far ? 'slab' : rng.pick(BLOCKS);
      const w = name === 'estate_c' ? 55 : far ? 46 : 44;
      st.place(name, s, x + w / 2, { ry: rng.range(-0.012, 0.012), sy: rng.range(0.94, 1.08), inst: [rng.next() * 0.99, 0, rng.range(0, 0.12), 0] });
      x += w + rng.range(5, 11);
    }
    if (r < 7)
      for (let y = -half - 76; y < half + 76; y += 56) {
        st.place('yard', s - TITLE.step / 2, y + 28, {}, 'ground');
        for (let i = 0; i < 3; i++) if (r < 5 || rng.chance(0.4)) st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', s - TITLE.step / 2 + rng.range(4.5, 6.5), y + rng.range(0, 56), { ry: rng.range(0, 6.28), scale: rng.range(0.9, 1.3), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
      }
  }
  for (let i = 0; i < 16; i++) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', rng.range(330, 470), rng.range(-380, 380), { ry: rng.chance(0.5) ? HALF : 0, sy: rng.range(0.8, 1.2) });
  const cars: Placed[] = [];
  for (const side of [1, -1])
    for (let i = 0; i < 7; i++) {
      const kind = i === 2 && side > 0 ? 'bus' : rng.pick(['taxi', 'sedan', 'van', 'taxi']);
      cars.push(st.place(kind, TITLE.street - side * 1.9, -110 + i * 33 + rng.range(-7, 7), { ry: -side * HALF }, 'solid', true));
    }
  return cars;
}

/** The train on the other side of the yellow line, as one long dynamic row of cars. */
export function passingTrain(st: Stage, cars: number, y: number): Placed[] {
  return Array.from({ length: cars }, (_, i) => st.place('traincar', i * 19.4, -6.62, { y }, 'solid', true));
}
