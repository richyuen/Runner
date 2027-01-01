import type { Rng } from '../core/math';
import { OPEN, ROOF, wayOut } from '../game/kinds';
import type { Obstacle } from '../game/Level';
import { Flock } from './birds';
import { FACADES, STANDING, who } from './scenery';
import type { Placed, Stage } from './Stage';

/** It is a wider street than hers: room for three lanes of it, and none of them any use. */
const WIDE = 1.25;
const KERB = 4.69;
const WALL = 9.3;
const HALF = Math.PI / 2;
/** How much is left between one bumper and the next. */
const CRACK = 0.4;
/** Where she comes out of the one that she was in: metres before the leg begins. */
export const HATCH = -4.6;
/** The front of the queue: metres after the leg has ended. And from there to the way down on the other side of the crossing. */
export const BRINK = 5.4;
export const ACROSS = 8.6;
/** Big enough to be seen from the far end of the street. */
const METRO = { prop: 'r_metro', scale: 1.42, long: 8.4 };

type On = 'bus' | 'lorry' | 'tarp' | 'deck';
interface Body {
  prop: string;
  as: On;
  /** As it was built, and how short and how long it may be made. */
  long: number;
  least: number;
  most: number;
  weight: number;
}
const BODIES: readonly Body[] = [
  { prop: 'r_bus', as: 'bus', long: 11.4, least: 8.5, most: 12.4, weight: 3 },
  { prop: 'r_bus2', as: 'bus', long: 11.4, least: 8.5, most: 12.4, weight: 2.4 },
  { prop: 'r_lorry', as: 'lorry', long: 7.2, least: 5.9, most: 8.6, weight: 2 },
  { prop: 'r_lorry2', as: 'lorry', long: 7.2, least: 5.9, most: 8.6, weight: 2 },
  { prop: 'r_tarp', as: 'tarp', long: 6.2, least: 4.9, most: 7.1, weight: 2.2 },
  { prop: 'r_deck', as: 'deck', long: 12, least: 10.6, most: 13.4, weight: 1 },
];
const LEAST = 4.9;

/** Something that has to have a roof under it, from here to there, and perhaps the roof of something in particular. */
export interface Load {
  from: number;
  to: number;
  on?: On;
  /** It has come out through a hatch, and there had better not be another one right beside it. */
  hatch?: number;
}
export interface Stuck {
  body: Body;
  s: number;
  long: number;
}

/** Bumper to bumper from `a` to `b`, and nothing that stands on top has one foot on each of two of them. */
export function stack(a: number, b: number, loads: readonly Load[], rng: Rng): Stuck[] | null {
  const tried = new Set<number>();
  const suits = (body: Body, from: number, to: number) => {
    const mid = (from + to) / 2;
    const k = (to - from) / body.long;
    return loads.every((l) => {
      if (l.to < from - CRACK || l.from > to + CRACK) return true;
      if (l.from < from + 0.1 || l.to > to - 0.1) return false;
      if (l.hatch !== undefined && body.as === 'bus' && [-3.5, 3.5].some((y) => Math.abs(mid + y * k - l.hatch!) < 1.15)) return false;
      return !l.on || l.on === body.as;
    });
  };
  const rest = (from: number): Stuck[] | null => {
    const left = b - from;
    const key = Math.round(from * 5);
    if (tried.has(key)) return null;
    const bag = BODIES.map((q) => [q, q.weight] as const);
    while (bag.length) {
      const body = rng.weighted(bag);
      bag.splice(bag.findIndex(([q]) => q === body), 1);
      for (let i = 0; i < 6; i++) {
        // the last of them ends where the roofs do, and whatever is left after any of the others has to be enough for one more
        const last = left >= body.least && left <= body.most;
        const long = last ? left : Math.min(rng.range(body.least, body.most), left - CRACK - LEAST);
        if (long < body.least || !suits(body, from, from + long)) {
          if (last) break;
          continue;
        }
        const here = { body, s: from + long / 2, long };
        if (last) return [here];
        const more = rest(from + long + CRACK);
        if (more) return [here, ...more];
      }
    }
    tried.add(key);
    return null;
  };
  return rest(a);
}

/** What there is in one lane, and where there is nothing: fits something under everything. */
export function queue(obs: readonly Obstacle[], lane: number, from: number, to: number, rng: Rng): Stuck[] {
  const mine = obs.filter((o) => o.lane === lane && o.kind.span !== 'full');
  const loads: Load[] = mine.filter((o) => o.kind.on).map((o) => ({ from: o.s - o.kind.l, to: o.s + o.kind.l, on: o.kind.on, hatch: o.name === 'r_hatch' ? o.s : undefined }));
  if (lane === 1) loads.push({ from: HATCH - 0.5, to: HATCH + 0.5, on: 'bus', hatch: HATCH });
  const out: Stuck[] = [];
  let a = from;
  for (const o of [...mine.filter((q) => q.kind.deep), null]) {
    const b = o ? o.s - o.kind.l : to;
    const here = stack(a, b, loads, rng) ?? stack(a, b, loads.map((l) => ({ ...l, on: undefined })), rng);
    // (this never happens, but if it did she would still need something to run on)
    out.push(...(here ?? [{ body: BODIES[2]!, s: (a + b) / 2, long: b - a }]));
    if (o) a = o.s + o.kind.l;
  }
  return out;
}

/** What there is in that street that does not keep still. */
interface Alive {
  /** The way out of the bus she was in, and who was sitting beside it. */
  out: Placed[];
  waiting: Flock;
  /** Everybody else with wings, from one end to the other. */
  flocks: Flock[];
}

/** Nothing has moved here for an hour. She has the roofs at nought, and the street is where it would be from up there. */
export function jamScenery(st: Stage, rng: Rng, len: number, spacing: number, obs: readonly Obstacle[], ahead: number): Alive {
  const start = -80;
  const end = len + ahead;
  const y = -ROOF;
  const stop = len + BRINK;
  const front = stop + ACROSS;
  const roofs: { lane: number; from: number; to: number }[] = [];
  const park = (lane: number, from: number, to: number, what: readonly Obstacle[]) => {
    for (const q of queue(what, lane, from, to, rng)) {
      st.place(q.body.prop, q.s, (lane - 1) * spacing + rng.range(-0.05, 0.05), { y, sz: q.long / q.body.long, ry: rng.range(-0.007, 0.007) });
      roofs.push({ lane, from: q.s - q.long / 2, to: q.s + q.long / 2 });
    }
  };
  for (const lane of [0, 1, 2]) {
    park(lane, start + lane * 3, stop - [0.5, 0, 0.8][lane]!, obs);
    // and on the other side it goes on like that
    park(lane, front + METRO.long * METRO.scale + 2.5 + lane, end, []);
  }
  const out = wayOut(st, HATCH, 0, OPEN, true);

  // the front of the queue, and where she is going
  st.place('crossing', stop + 3.4, 0, { y: y + 0.01, scale: WIDE }, 'ground');
  for (let i = 0; i < 5; i++) st.place(rng.pick(['walk1a', 'walk2b', 'p1', 'walk1b', 'walk2a']), stop + 3.4 + rng.range(-1.6, 1.6), (i - 2) * 1.9 + rng.range(-0.5, 0.5), { y, ry: (rng.chance(0.5) ? 1 : -1) * HALF + rng.range(-0.3, 0.3), inst: who(rng, 0) }, 'crowd');
  st.place(METRO.prop, front, 0, { y, scale: METRO.scale });

  // room to sit down, with nothing in the way and nothing that she could take for something in the way
  const flocks: Flock[] = [];
  for (let s = 16 + rng.range(0, 8); s < len; s += rng.range(20, 36)) {
    const free = roofs.filter((q) => q.from < s - 1.8 && q.to > s + 1.8 && obs.every((o) => Math.abs(o.s - s) > o.kind.l + 4 || (o.lane !== q.lane && o.kind.span !== 'full')));
    if (free.length) flocks.push(new Flock(st, rng, s, (rng.pick(free).lane - 1) * spacing, rng.int(5, 8)));
  }
  const waiting = new Flock(st, rng, HATCH - 1.6, 0, 9, [1.7, 1.1], [-5, 2]);
  waiting.settle(false);

  for (let s = start; s < end; s += 14 * WIDE) st.place(rng.chance(0.5) ? 'ground_a' : 'ground_b', s, 0, { y, scale: WIDE, ry: rng.chance(0.5) ? Math.PI : 0 }, 'ground');
  for (const side of [1, -1]) {
    const turned = side > 0 ? 0 : Math.PI;
    let last = '';
    for (let s = start + 1 + (side > 0 ? 0 : 5); s < end; ) {
      if (rng.chance(0.1)) {
        st.place('gap', s + 3, side * (WALL - 0.5), { y, ry: turned });
        s += 6;
        continue;
      }
      let f = rng.pick(FACADES) as string;
      if (f === last) f = rng.pick(FACADES);
      last = f;
      st.place(f, s + 7, side * WALL, { y, ry: turned });
      s += 14.05;
    }
    for (let s = 10; s < end; s += rng.range(26, 44)) st.place(rng.chance(0.5) ? 'tower_a' : 'tower_b', s, side * rng.range(32, 54), { y, ry: rng.chance(0.5) ? HALF : 0 });
    // what sticks out from the walls at this height
    for (let s = start + rng.range(0, 12); s < end; s += rng.range(11, 26)) st.place(rng.pick(['r_blade_a', 'r_blade_b', 'r_blade_c']), s, side * (WALL - 1.05), { y: rng.range(1.3, 2.3) });
    for (let s = start + rng.range(0, 9); s < end; s += rng.range(5, 12)) {
      const kind = rng.weighted([['tree', 4], ['lamp', 2], ['folk', 4], ['bikes', 2.4]] as const);
      if (kind === 'tree') st.place(rng.chance(0.5) ? 'tree_a' : 'tree_b', s, side * (KERB + 2.1), { y, ry: rng.range(0, 6.28), scale: rng.range(0.85, 1.05), inst: [rng.next() * 0.99, 1.6, 0, 0] }, 'wind');
      else if (kind === 'lamp') st.place('lamp', s, side * (KERB + 0.6), { y, ry: turned });
      else if (kind === 'bikes') st.place('bike_row', s, side * (KERB + 1.2), { y, ry: turned });
      else for (let i = rng.int(1, 3); i > 0; i--) st.place(rng.pick([...STANDING, 'walk1a', 'walk2b']), s + rng.range(-1.2, 1.2), side * rng.range(KERB + 0.7, WALL - 1), { y: y + 0.14 * WIDE, ry: rng.range(0, 6.28), inst: who(rng, 0) }, 'crowd');
    }
    for (let s = -84; s < end; s += 28) {
      st.place('pole', s - 14, side * (WALL - 1.5), { y });
      st.place('wires', s, side * (WALL - 1.5), { y }, 'wire');
    }
  }
  for (let s = start + 6; s < end; s += rng.range(18, 42)) if (Math.abs(s - front) > 9) st.place('span', s, 0, { y: y + 1.1, scale: WIDE, sy: 1 / WIDE, ry: rng.range(-0.3, 0.3) }, 'wire');

  // where there is a way through for anybody on foot, there is somebody on foot
  for (const o of obs) {
    if (o.name !== 'r_gap') continue;
    const all = obs.filter((q) => q.name === 'r_gap' && Math.abs(q.s - o.s) < 0.1).length === 3;
    if (all && o.lane === 1) st.place('crossing', o.s, 0, { y: y + 0.01, scale: WIDE }, 'ground');
    for (let i = all ? 2 : rng.chance(0.45) ? 1 : 0; i > 0; i--)
      st.place(rng.pick(all ? ['walk1a', 'walk2b', 'p1', 'walk1b', 'walk2a'] : STANDING), o.s + rng.range(-0.9, 0.9), o.x + rng.range(-1, 1), { y, ry: (rng.chance(0.5) ? 1 : -1) * HALF + rng.range(-0.3, 0.3), inst: who(rng, 0) }, 'crowd');
  }
  return { out, waiting, flocks };
}
