import type { Rng } from '../core/math';
import type { Placed, Stage } from '../world/Stage';
import { cars } from '../world/traffic';

/** How you get past it. `bounce` can be dodged like a block, or jumped on; `ride` has to be got up on and run along. */
export type Way = 'jump' | 'slide' | 'block' | 'bounce' | 'ride';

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
  /** Its outline from the side, if she can run along the top: metres from its middle and up, from the near end to the far one. */
  top?: readonly (readonly [number, number])[];
  /** It stands a little to one side: she can land on it, but from the ground she just runs past. */
  aside?: boolean;
  /** There is nothing here to stand on: so many metres down to what there is. */
  deep?: number;
  /** What it stands on the roof of. */
  on?: 'bus' | 'lorry' | 'deck';
  /** A knock sets it swinging by so many radians, and that is all. */
  swings?: number;
  put: (st: Stage, s: number, x: number, rng: Rng) => Placed[];
}

const simple = (prop: string, o: { turn?: number; flip?: boolean; dyn?: boolean } = {}) => (st: Stage, s: number, x: number, rng: Rng) => [
  st.place(prop, s, x, { ry: (o.flip ? Math.PI : 0) + (o.turn ? rng.range(-o.turn, o.turn) : 0) }, 'solid', o.dyn),
];

/** The same thing turned to stand along the way instead of across it, with its face to a camera on the right. */
const along = (prop: string, dyn = false) => (st: Stage, s: number, x: number) => [st.place(prop, s, x, { ry: Math.PI / 2 }, 'solid', dyn)];

/** How far behind her the things stand that she can run past. */
export const ASIDE = 1.7;

/** Hangs from high up, so that is where it is held: a knock sets it swinging. */
const hung = (prop: string, y = 9) => (st: Stage, s: number, x: number) => [st.place(prop, s, x, { y }, 'solid', true)];

/** A car from the side: boot, back window, roof, windscreen, bonnet. */
const CAR = [[-2.25, 0.86], [-2.12, 0.97], [-1.62, 1.02], [-1.05, 1.4], [-0.55, 1.45], [0.35, 1.44], [1.02, 1.0], [1.75, 0.9], [2.2, 0.8]] as const;
const flip = (line: readonly (readonly [number, number])[]) => line.map(([s, y]) => [-s, y] as const).reverse();
const level = (l: number, y: number) => [[-l, y], [l, y]] as const;

/** How far down the street is from the roofs of everything that is stuck in it. */
export const ROOF = 3.02;
/** How far somebody down there can still move up. */
export const CREEP = 0.7;
/** What the traffic lights hang from, and the washing, and how far up that is. */
const WIRE = 3.5;
const LINE = 2.46;

const STANDERS = ['p1', 'p2', 'p3', 'p5', 'p6', 'p8'] as const;
const STRAPHANGERS = ['p4', 'p7'] as const;

/** A knot of commuters filling one lane, some of them hanging on to a strap. */
const huddle = (n: number, spread: number) => (st: Stage, s: number, x: number, rng: Rng) => {
  const out: Placed[] = [];
  const base = rng.range(0, 6.28);
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 6.28;
    const who = rng.chance(0.35) ? rng.pick(STRAPHANGERS) : rng.pick(STANDERS);
    out.push(st.place(who, s + Math.sin(a) * spread * 1.15, x + Math.cos(a) * spread, { ry: rng.range(0, 6.28), scale: rng.range(0.95, 1.06), inst: [rng.next() * 0.99, 1, rng.range(0, 0.18), 0] }, 'crowd'));
  }
  return out;
};

/** Shut, and as far as it goes. */
const SHUT = 0;
export const OPEN = -1.86;
/** The way out through the roof of a bus, for emergencies. The inside of the lid says so, to whoever comes up behind it, or with `back` to whoever is in front. */
export function wayOut(st: Stage, s: number, x: number, turn = SHUT, back = false): Placed[] {
  return [st.place('r_frame', s, x), st.place('r_lid', s + (back ? -0.48 : 0.48), x, { y: 0.1, rx: turn, ry: back ? Math.PI : 0 }, 'solid', back)];
}

/** On two rods, from a wire across the street. */
const wired = (prop: string) => (st: Stage, s: number, x: number) => [st.place(prop, s, x, { y: WIRE }), st.place('r_line', s, 0, { y: WIRE })];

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
  // -- the same street from the side
  s_fence: { way: 'jump', w: 1, l: 1.1, y0: 0, y1: 1.02, weight: 0, put: along('fence') },
  s_works: { way: 'jump', w: 1, l: 1.1, y0: 0, y1: 0.94, weight: 0, put: along('works') },
  s_bins: { way: 'jump', w: 1, l: 0.6, y0: 0, y1: 1.02, weight: 0, put: simple('bins') },
  s_sign: { way: 'slide', w: 1, l: 1.3, y0: 1.18, y1: 2.0, weight: 0, put: hung('s_sign') },
  s_quilts: { way: 'slide', w: 1, l: 1.6, y0: 1.16, y1: 2.6, weight: 0, put: hung('s_quilts') },
  s_scaffold: { way: 'slide', w: 1, l: 2.3, y0: 1.2, y1: 2.6, weight: 0, put: simple('s_scaffold') },
  s_taxi: { way: 'ride', w: 1, l: 2.2, y0: 0, y1: 1.45, weight: 0, top: CAR, put: simple('taxi') },
  s_sedan: { way: 'ride', w: 1, l: 2.2, y0: 0, y1: 1.45, weight: 0, top: CAR, put: simple('sedan') },
  s_van: { way: 'ride', w: 1, l: 2.0, y0: 0, y1: 1.93, weight: 0, top: [[-2.0, 1.86], [-1.0, 1.93], [0.8, 1.9], [1.35, 1.74], [1.86, 1.06], [2.0, 0.9]], put: simple('s_van') },
  s_bus: { way: 'ride', aside: true, w: 1, l: 5.75, y0: 0, y1: 3.24, weight: 0, top: [[-5.75, 3.0], [-5.5, 3.02], [-2.6, 3.02], [-2.4, 3.24], [0, 3.24], [0.2, 3.02], [1.7, 3.02], [1.9, 3.19], [3.3, 3.19], [3.5, 3.02], [5.6, 3.02], [5.75, 2.9]], put: (st, s) => [st.place('bus', s, -ASIDE)] },
  s_courier: {
    way: 'jump', w: 1, l: 0.75, y0: 0, y1: 1.7, weight: 0, move: 5,
    put: (st, s, x, rng) => {
      const seed: [number, number, number, number] = [rng.next() * 0.99, 0, 0, 0];
      return [st.place('scooter', s, x, { ry: Math.PI, inst: seed }, 'solid', true), st.place('rider', s, x, { ry: Math.PI, inst: seed }, 'solid', true)];
    },
  },
  s_oncoming: { way: 'ride', w: 1, l: 2.2, y0: 0, y1: 1.45, weight: 0, move: 5, top: flip(CAR), put: simple('taxi', { flip: true, dyn: true }) },
  // -- carriages
  crowd3: { way: 'block', w: 0.62, l: 0.62, y0: 0, y1: 2, weight: 5, put: huddle(3, 0.36) },
  crowd2: { way: 'block', w: 0.58, l: 0.5, y0: 0, y1: 2, weight: 4, put: huddle(2, 0.27) },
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
  walker: {
    way: 'block', w: 0.36, l: 0.35, y0: 0, y1: 1.9, weight: 4, move: 2.2, day: 2,
    put: (st, s, x, rng) => {
      const w = rng.chance(0.5) ? 'walk1' : 'walk2';
      const inst: [number, number, number, number] = [rng.next() * 0.99, 0.6, 0, 0];
      return ['a', 'b'].map((f) => st.place(w + f, s, x, { ry: Math.PI, inst }, 'crowd', true));
    },
  },
  s_gate: { way: 'jump', w: 1, l: 0.85, y0: 0, y1: 1.02, weight: 0, put: simple('gate') },
  s_belt: { way: 'jump', w: 1, l: 1.0, y0: 0, y1: 0.95, weight: 0, put: along('belt') },
  s_wet: { way: 'jump', w: 1, l: 0.75, y0: 0, y1: 0.9, weight: 0, put: along('wetfloor') },
  s_cases: { way: 'jump', w: 1, l: 0.5, y0: 0, y1: 0.86, weight: 0, put: along('suitcases') },
  s_lowsign: { way: 'slide', w: 1, l: 1.25, y0: 1.18, y1: 2.0, weight: 0, put: hung('s_lowsign') },
  s_bench: { way: 'ride', w: 1, l: 1.3, y0: 0, y1: 0.48, weight: 0, top: level(1.3, 0.48), put: simple('s_bench') },
  s_kiosk: { way: 'ride', w: 1, l: 1.5, y0: 0, y1: 1.2, weight: 0, top: level(1.5, 1.2), put: simple('s_kiosk') },
  // -- office
  s_files: { way: 'jump', w: 1, l: 0.95, y0: 0, y1: 0.7, weight: 0, put: along('files') },
  s_copier: { way: 'jump', w: 1, l: 0.7, y0: 0, y1: 1.1, weight: 0, put: along('s_copier') },
  s_chair: { way: 'jump', w: 1, l: 0.35, y0: 0, y1: 1.05, weight: 0, move: 3, put: (st, s, x, rng) => [st.place('chair', s, x, { ry: rng.range(0, 6) }, 'solid', true)] },
  s_slogan: { way: 'slide', w: 1, l: 1.4, y0: 1.18, y1: 1.95, weight: 0, put: hung('s_slogan', 4.98) },
  s_desks: { way: 'ride', w: 1, l: 2.4, y0: 0, y1: 0.75, weight: 0, top: level(2.4, 0.75), put: simple('s_desks') },
  s_cabinet: { way: 'ride', w: 1, l: 1.8, y0: 0, y1: 1.15, weight: 0, top: level(1.8, 1.15), put: simple('s_cabinet') },
  // -- over the roofs of whatever is stuck
  r_gap: { way: 'jump', w: 1.15, l: 1.7, y0: 0, y1: 0.3, weight: 9, deep: ROOF, put: () => [] },
  r_aircon: { way: 'jump', w: 0.93, l: 0.7, y0: 0, y1: 0.86, weight: 3, on: 'bus', put: simple('r_aircon') },
  r_luggage: { way: 'jump', w: 0.95, l: 0.5, y0: 0, y1: 0.86, weight: 2, on: 'bus', put: simple('r_luggage', { turn: 0.06 }) },
  r_hatch: {
    way: 'jump', w: 0.52, l: 0.46, y0: 0, y1: 0.98, weight: 2, on: 'bus',
    put: (st, s, x, rng) => [
      ...wayOut(st, s, x, OPEN),
      st.place(rng.pick(STANDERS), s, x, { y: -0.84, ry: Math.PI + rng.range(-0.35, 0.35), inst: [rng.next() * 0.99, 0.35, 0, 0] }, 'crowd'),
    ],
  },
  r_light: { way: 'slide', w: 1.15, l: 0.2, y0: 1.18, y1: 1.7, weight: 4, span: 'tile', swings: 0.3, put: wired('r_light') },
  r_sign: { way: 'slide', w: 1.15, l: 0.2, y0: 1.18, y1: 2.05, weight: 2, span: 'tile', swings: 0.3, put: wired('r_sign') },
  r_limit: { way: 'slide', w: 4.6, l: 0.2, y0: 1.18, y1: 2.36, weight: 3, span: 'full', swings: 0.03, put: (st, s) => [st.place('r_limit', s, 0)] },
  r_laundry: { way: 'slide', w: 4.6, l: 0.2, y0: 1.2, y1: 2.5, weight: 3, span: 'full', swings: 0.5, put: (st, s) => [st.place('r_laundry', s, 0, { y: LINE })] },
  r_banner: { way: 'slide', w: 4.6, l: 0.2, y0: 1.18, y1: 2.0, weight: 2, span: 'full', swings: 0.4, put: (st, s) => [st.place('r_banner', s, 0, { y: LINE })] },
  r_goods: { way: 'block', w: 0.95, l: 0.6, y0: 0, y1: 2.3, weight: 3, on: 'lorry', put: simple('r_goods', { turn: 0.05 }) },
  r_water: { way: 'block', w: 0.98, l: 0.62, y0: 0, y1: 2.2, weight: 3, on: 'lorry', put: simple('r_water') },
  r_folk: { way: 'block', w: 0.62, l: 0.62, y0: 0, y1: 2, weight: 3, on: 'bus', put: huddle(3, 0.36) },
  r_car: { way: 'bounce', w: 0.9, l: 2.15, y0: 0, y1: 1.42, weight: 3, on: 'deck', put: (st, s, x, rng) => [st.place(rng.chance(0.5) ? 'r_taxi' : 'r_saloon', s, x, { inst: [rng.next() * 0.99, 0, 0, 0] })] },
  /** Nobody who is no higher than a car can be run across. But they do give, if she lands on them. */
  r_hole: {
    way: 'block', w: 1.15, l: 5.45, y0: 0, y1: 0.3, weight: 5, deep: ROOF - 1.45,
    put: (st, s, x, rng) => cars(st, s - 5.45, s + 5.45, x, -ROOF, rng, { room: CREEP }),
  },
} satisfies Record<string, Kind>;

export type KindName = keyof typeof KINDS;
