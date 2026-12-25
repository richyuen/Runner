import type { Rng } from '../core/math';
import type { Placed, Stage } from '../world/Stage';

/** How you get past it. `bounce` can be dodged like a block, or jumped on. */
export type Way = 'jump' | 'slide' | 'block' | 'bounce';

export interface Kind {
  way: Way;
  /** Half width, half length along the street, bottom and top, in metres. */
  w: number;
  l: number;
  y0: number;
  y1: number;
  weight: number;
  /** Metres per second towards (+) or away from (-) the runner. */
  move?: number;
  /** Earliest day this turns up. */
  day?: number;
  /** Can block every lane at once: 'tile' is repeated per lane, 'full' is one prop across the lot. */
  span?: 'tile' | 'full';
  put: (st: Stage, s: number, x: number, rng: Rng) => Placed[];
}

const simple = (prop: string, o: { turn?: number; flip?: boolean; dyn?: boolean } = {}) => (st: Stage, s: number, x: number, rng: Rng) => [
  st.place(prop, s, x, { ry: (o.flip ? Math.PI : 0) + (o.turn ? rng.range(-o.turn, o.turn) : 0) }, 'solid', o.dyn),
];

const STANDERS = ['p1', 'p2', 'p3', 'p5', 'p6', 'p8'] as const;
export const STRAPHANGERS = ['p4', 'p7'] as const;

/** A knot of commuters filling one lane. */
const huddle = (n: number, spread: number, straps = false) => (st: Stage, s: number, x: number, rng: Rng) => {
  const out: Placed[] = [];
  const base = rng.range(0, 6.28);
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 6.28;
    const r = n === 1 ? 0 : spread;
    const who = straps && rng.chance(0.35) ? rng.pick(STRAPHANGERS) : rng.pick(STANDERS);
    out.push(st.place(who, s + Math.sin(a) * r * 1.15, x + Math.cos(a) * r, { ry: rng.range(0, 6.28), scale: rng.range(0.95, 1.06), inst: [rng.next() * 0.99, 1, rng.range(0, 0.18), 0] }, 'crowd'));
  }
  return out;
};

export const KINDS = {
  // -- street
  fence: { way: 'jump', w: 1.1, l: 0.2, y0: 0, y1: 1.02, weight: 4, put: simple('fence') },
  heap: { way: 'jump', w: 0.95, l: 0.8, y0: 0, y1: 0.72, weight: 3, put: simple('bike_heap', { turn: 0.5 }) },
  cabbages: { way: 'jump', w: 0.95, l: 0.45, y0: 0, y1: 0.76, weight: 3, put: simple('cabbages') },
  works: { way: 'jump', w: 1.1, l: 0.3, y0: 0, y1: 0.94, weight: 2, put: simple('works') },
  boxes: { way: 'jump', w: 0.95, l: 0.35, y0: 0, y1: 0.96, weight: 2, put: simple('boxes', { turn: 0.2 }) },
  pipe: { way: 'slide', w: 1.2, l: 0.3, y0: 1.18, y1: 2.6, weight: 4, span: 'tile', put: simple('pipe') },
  boom: { way: 'slide', w: 1.25, l: 0.15, y0: 1.18, y1: 2.2, weight: 3, put: simple('boom') },
  washing: { way: 'slide', w: 1.15, l: 0.15, y0: 1.18, y1: 2.5, weight: 3, span: 'tile', put: simple('washing') },
  van: { way: 'block', w: 0.86, l: 2.0, y0: 0, y1: 2.4, weight: 4, put: simple('van', { turn: 0.05 }) },
  cart: { way: 'block', w: 0.78, l: 0.85, y0: 0, y1: 2.6, weight: 3, put: simple('cart', { turn: 0.25 }) },
  trike: { way: 'block', w: 0.7, l: 1.4, y0: 0, y1: 2.2, weight: 3, put: simple('trike', { turn: 0.08 }) },
  bus: { way: 'block', w: 1.28, l: 5.8, y0: 0, y1: 3.2, weight: 1.6, put: simple('bus') },
  taxi: { way: 'bounce', w: 0.9, l: 2.15, y0: 0, y1: 1.42, weight: 4, put: simple('taxi', { turn: 0.05 }) },
  sedan: { way: 'bounce', w: 0.9, l: 2.15, y0: 0, y1: 1.42, weight: 3, put: simple('sedan', { turn: 0.05 }) },
  courier: {
    way: 'block', w: 0.42, l: 0.8, y0: 0, y1: 1.8, weight: 3, move: 8, day: 2,
    put: (st, s, x, rng) => {
      const seed: [number, number, number, number] = [rng.next() * 0.99, 0, 0, 0];
      return [st.place('scooter', s, x, { ry: Math.PI, inst: seed }, 'solid', true), st.place('rider', s, x, { ry: Math.PI, inst: seed }, 'solid', true)];
    },
  },
  oncoming: { way: 'bounce', w: 0.9, l: 2.15, y0: 0, y1: 1.42, weight: 2, move: 9, day: 3, put: simple('taxi', { flip: true, dyn: true }) },
  slowbus: { way: 'block', w: 1.28, l: 5.8, y0: 0, y1: 3.2, weight: 1, move: -6, day: 3, put: simple('bus', { dyn: true }) },
  // -- carriages
  crowd3: { way: 'block', w: 0.62, l: 0.62, y0: 0, y1: 2, weight: 5, put: huddle(3, 0.36, true) },
  crowd2: { way: 'block', w: 0.58, l: 0.5, y0: 0, y1: 2, weight: 4, put: huddle(2, 0.27, true) },
  bags: { way: 'jump', w: 0.62, l: 0.35, y0: 0, y1: 0.8, weight: 5, put: simple('suitcases', { turn: 0.3 }) },
  nap: { way: 'jump', w: 0.5, l: 0.4, y0: 0, y1: 0.98, weight: 3, put: (st, s, x, rng) => [st.place(rng.pick(['sit1', 'sit3']), s, x, { ry: rng.range(-0.5, 0.5) + Math.PI, scale: 0.86, inst: [rng.next() * 0.99, 0.6, 0, 0] }, 'crowd')] },
  carpet: {
    way: 'slide', w: 2.4, l: 0.22, y0: 1.18, y1: 1.7, weight: 3, span: 'full',
    put: (st, s, _x, rng) => [
      st.place('carpet', s, 0),
      ...[-1, 1].map((side) => st.place(rng.pick(STANDERS), s + 0.26, side * 2.12, { ry: rng.range(-0.3, 0.3), inst: [rng.next() * 0.99, 0.5, 0, 0] }, 'crowd')),
    ],
  },
  // -- station
  gate: { way: 'jump', w: 1.05, l: 0.5, y0: 0, y1: 0.98, weight: 0, span: 'tile', put: simple('gate') },
  belt: { way: 'jump', w: 0.95, l: 0.15, y0: 0, y1: 0.95, weight: 4, put: simple('belt') },
  wetfloor: { way: 'jump', w: 0.85, l: 0.3, y0: 0, y1: 0.8, weight: 4, put: simple('wetfloor') },
  suitcases: { way: 'jump', w: 0.7, l: 0.35, y0: 0, y1: 0.8, weight: 3, put: simple('suitcases', { turn: 0.4 }) },
  lowsign: { way: 'slide', w: 1.02, l: 0.12, y0: 1.18, y1: 2.0, weight: 5, span: 'tile', put: simple('lowsign') },
  pillar: { way: 'block', w: 0.48, l: 0.48, y0: 0, y1: 4, weight: 3, put: simple('pillar') },
  vending: { way: 'block', w: 0.6, l: 0.45, y0: 0, y1: 2, weight: 3, put: simple('vending') },
  trolley: { way: 'block', w: 0.62, l: 0.8, y0: 0, y1: 1.7, weight: 3, put: simple('trolley', { turn: 0.2 }) },
  queue: { way: 'block', w: 0.55, l: 1.5, y0: 0, y1: 2, weight: 4, put: (st, s, x, rng) => [-1.1, 0, 1.1].flatMap((d) => huddle(1, 0)(st, s + d, x + rng.range(-0.1, 0.1), rng)) },
  walker: {
    way: 'block', w: 0.36, l: 0.35, y0: 0, y1: 1.9, weight: 4, move: 2.2, day: 2,
    put: (st, s, x, rng) => {
      const w = rng.chance(0.5) ? 'walk1' : 'walk2';
      const inst: [number, number, number, number] = [rng.next() * 0.99, 0.6, 0, 0];
      return ['a', 'b'].map((f) => st.place(w + f, s, x, { ry: Math.PI, inst }, 'crowd', true));
    },
  },
  // -- office
  chair: { way: 'jump', w: 0.4, l: 0.35, y0: 0, y1: 1.02, weight: 4, move: 3.5, day: 2, put: (st, s, x, rng) => [st.place('chair', s, x, { ry: rng.range(0, 6) }, 'solid', true)] },
  files: { way: 'jump', w: 0.9, l: 0.3, y0: 0, y1: 0.66, weight: 4, put: simple('files') },
  desk: { way: 'jump', w: 0.95, l: 0.4, y0: 0, y1: 0.92, weight: 4, put: simple('desk', { turn: 0.06 }) },
  banner: { way: 'slide', w: 3.05, l: 0.12, y0: 1.18, y1: 2.0, weight: 3, span: 'full', put: simple('banner') },
  copier: { way: 'block', w: 0.72, l: 0.45, y0: 0, y1: 1.9, weight: 4, put: simple('copier', { turn: 0.15 }) },
  cooler: { way: 'block', w: 0.6, l: 0.4, y0: 0, y1: 1.9, weight: 3, put: simple('cooler') },
  partition: { way: 'block', w: 0.95, l: 0.2, y0: 0, y1: 1.9, weight: 4, put: simple('partition') },
  meeting: { way: 'block', w: 0.62, l: 0.6, y0: 0, y1: 2, weight: 4, put: huddle(3, 0.4) },
} satisfies Record<string, Kind>;

export type KindName = keyof typeof KINDS;
