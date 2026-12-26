import { clamp, lerp, type Rng } from '../core/math';
import type { Stage } from '../world/Stage';
import { cruise, ease, gap as between, tight } from './days';
import { KINDS, type Kind, type KindName } from './kinds';
import { inWay, type Level, type Obstacle, type Pickup, type Step } from './Level';
import { LEAP, leapTimeAt, SLIDE_TIME, type Terrain } from './Player';

/**
 * The stretches seen from the side. There is one way to go, so there are no lanes: everything has to be jumped,
 * slid under, or got up on and run along.
 */

/** How the page is laid out: metres from one edge to the other where she is, how far along it she keeps, how far up it the ground is, and how much there is to see ahead of her. */
export const layout = (aspect: number) => {
  const k = clamp((aspect - 0.6) / 1.1);
  const wide = 16.3 * clamp(aspect, 0.4, 2.7) ** 0.44;
  const at = lerp(0.16, 0.28, k);
  return { wide, at, foot: lerp(0.36, 0.25, k), ahead: wide * (1 - at) };
};

/** Metres a second. What comes in at the edge of the page has to be there long enough to be read, so a narrow one goes slower. */
export const sideSpeed = (day: number, aspect: number) => clamp(Math.min(layout(aspect).ahead / (0.95 + 0.47 * ease(day)), cruise(day) * 0.8), 9.2, 20);

/** Metres up to the top of something at `s`, from the ground. */
export function topOf(o: Pick<Obstacle, 'kind' | 's' | 'y'>, s: number) {
  const line = o.kind.top;
  if (!line) return o.y + o.kind.y1;
  const at = s - o.s;
  let i = 1;
  while (i < line.length - 1 && line[i]![0] < at) i++;
  const [a, ya] = line[i - 1]!;
  const [b, yb] = line[i]!;
  return o.y + lerp(ya, yb, clamp((at - a) / (b - a)));
}

/** What a level has to offer her feet, and to threaten her head with. */
export const terrain = (level: Level): Terrain => ({
  floor(s, y) {
    let best = 0;
    for (const o of level.obstacles) {
      if (o.hit || !o.kind.top || Math.abs(o.s - s) > o.kind.l) continue;
      const h = topOf(o, s);
      if (h <= y && h > best) best = h;
    }
    return best;
  },
  roof(s, y) {
    let best = 99;
    for (const o of level.obstacles) {
      // (and a stride more: she may be a good way past it by the next time anybody looks)
      if (o.hit || o.kind.way !== 'slide' || Math.abs(o.s - s) > o.kind.l + 0.8) continue;
      const h = o.y + o.kind.y0;
      if (h > y + 0.5 && h < best) best = h;
    }
    return best;
  },
});

export type PieceName = 'gates' | 'hop' | 'duck' | 'hopduck' | 'duckhop' | 'double' | 'ride' | 'convoy' | 'islands' | 'under' | 'oncoming';

export interface SideSpec {
  /** What there is to jump, to slide under, and to run along the top of: each of those a row of things end to end. */
  hop: readonly KindName[];
  duck: readonly KindName[];
  ride?: readonly (readonly KindName[])[];
  /** Taller and taller, each to be reached from the one before. */
  convoy?: readonly KindName[];
  /** What comes the other way. */
  oncoming?: readonly KindName[];
  /** How often each piece turns up. */
  pieces: Partial<Record<PieceName, number>>;
  /** What to begin with. */
  script?: (day: number) => readonly PieceName[];
}

export interface CourseSpec {
  side: SideSpec;
  seconds: number;
  lead: number;
  tail: number;
  /** Stretches to leave empty, such as stairs. */
  clear?: readonly (readonly [number, number])[];
}

/** The first day a piece may turn up. */
const FROM: Record<PieceName, number> = { gates: 1, hop: 1, duck: 1, hopduck: 1, duckhop: 1, double: 2, ride: 1, convoy: 2, islands: 2, under: 3, oncoming: 2 };

/** Part of a course, worked out but not yet built. */
interface Plan {
  parts: { name: KindName; s: number; y: number }[];
  steps: Step[];
  /** Where to put the little clocks, in rows of four. */
  rows: [s: number, y: number][][];
  /** Where she has her feet on the ground again with nothing left to do. */
  free: number;
}

interface Pace {
  /** Metres a second. */
  v: number;
  /** Seconds in the air. */
  air: number;
  /** The least time there has to be between landing and the next thing. */
  react: number;
  day: number;
  rng: Rng;
  side: SideSpec;
}

/** How far past the near edge of something she is meant to come down. */
const ON = 0.9;
/** How long before she gets to it she is meant to be down on the floor. */
const DOWN = 0.14;

/** Seconds from take-off until she comes down to something `up` metres higher than where she started. */
const flight = (c: Pace, up: number) => (c.air / 2) * (1 + Math.sqrt(Math.max(0, 1 - up / LEAP)));
/** Seconds to drop that far from a standing start. */
const fall = (c: Pace, h: number) => c.air * Math.sqrt(h / LEAP) * 0.5;
const kind = (k: KindName) => KINDS[k] as Kind;
const near = (k: KindName) => kind(k).top?.[1]?.[1] ?? kind(k).y1;
const far = (k: KindName) => kind(k).top?.at(-1)?.[1] ?? kind(k).y1;

const join = (a: Plan, b: Plan): Plan => ({ parts: [...a.parts, ...b.parts], steps: [...a.steps, ...b.steps], rows: [...a.rows, ...b.rows], free: b.free });

/** And if she has come down in front of it, she can still get up on it from there. */
const foot = (s: number, name: KindName): Step[] => (kind(name).aside ? [] : [{ s, lane: 1, open: 0, way: 'ride', lead: 0.32, low: true }]);

/** Four of them along the way she flies: from `s`, `y` metres up, for `t` seconds. */
const arc = (c: Pace, s: number, y: number, t: number) =>
  [0.2, 0.4, 0.6, 0.8].map((k): [number, number] => {
    const u = (k * t) / c.air;
    return [s + k * t * c.v, y + 0.85 + 4 * (LEAP - 0.2) * u * (1 - u)];
  });
/** Rows of four along a level stretch, as many as there is room for. */
const line = (from: number, to: number, y: (s: number) => number) => {
  const rows: [number, number][][] = [];
  for (let s = from; s + 3.6 <= to; s += 5.2) rows.push([0, 1, 2, 3].map((i) => [s + i * 1.2, y(s + i * 1.2)]));
  return rows;
};

/** Each takes the place where she leaves the ground, or goes down on it, and puts the rest where it has to be. */
const PIECES: Record<PieceName, (c: Pace, s: number) => Plan> = {
  hop(c, s) {
    const at = s + (c.v * c.air) / 2;
    return { parts: [{ name: c.rng.pick(c.side.hop), s: at, y: 0 }], steps: [{ s: at, lane: 1, open: 0, way: 'jump', lead: c.air / 2 }], rows: [arc(c, s, 0, c.air)], free: s + c.v * c.air };
  },

  gates(c, s) {
    return PIECES.hop({ ...c, side: { ...c.side, hop: ['s_gate'] } }, s);
  },

  duck(c, s) {
    const name = c.rng.pick(c.side.duck);
    const l = kind(name).l + 0.18;
    const at = s + c.v * DOWN + l;
    return {
      parts: [{ name, s: at, y: 0 }],
      steps: [{ s: at, lane: 1, open: 0, way: 'slide', lead: l / c.v + DOWN }],
      rows: [[-1.8, -0.6, 0.6, 1.8].map((d) => [at + d, 0.42])],
      free: Math.max(s + c.v * SLIDE_TIME, at + l + 0.3),
    };
  },

  hopduck(c, s) {
    const a = PIECES.hop(c, s);
    return join(a, PIECES.duck(c, a.free + c.v * c.react));
  },
  duckhop(c, s) {
    const a = PIECES.duck(c, s);
    return join(a, PIECES.hop(c, a.free + c.v * c.react * 0.7));
  },
  double(c, s) {
    const a = PIECES.hop(c, s);
    return join(a, PIECES.hop(c, a.free + c.v * c.react));
  },

  ride(c, s) {
    return row(c, s, c.rng.pick(c.side.ride!));
  },

  /** Boot, roof, and on to whatever is parked in front of it. */
  convoy(c, s) {
    const all = c.side.convoy!.slice(0, c.day > 3 ? 3 : 2);
    let plan = row(c, s, all.slice(0, 1));
    for (let i = 1; i < all.length; i++) {
      const last = plan.parts.at(-1)!;
      const end = last.s + kind(last.name).l;
      const t = flight(c, near(all[i]!) - far(last.name));
      // anywhere from the middle of the roof to the end of the bonnet will do
      const go = end - 0.9;
      const a = go + c.v * t - ON - 0.7;
      const at = a + kind(all[i]!).l;
      const h = near(all[i]!);
      const b = at + kind(all[i]!).l;
      plan = join(plan, { parts: [{ name: all[i]!, s: at, y: 0 }], steps: [{ s: go, lane: 1, open: 0, way: 'jump', lead: 0 }, ...foot(a, all[i]!)], rows: [arc(c, go, far(last.name), t), ...line(a + ON + 2, b - 0.4, () => h + 0.9)], free: b + c.v * fall(c, far(all[i]!)) });
    }
    return plan;
  },

  /** Two rows with a gap between them. */
  islands(c, s) {
    const one = row(c, s, c.rng.pick(c.side.ride!));
    const last = one.parts.at(-1)!;
    const go = last.s + kind(last.name).l - 0.9;
    const next = c.rng.pick(c.side.ride!);
    const up = near(next[0]!) - far(last.name);
    const t = flight(c, up);
    const two = row(c, go, next, go + c.v * t - ON - 0.6);
    two.steps = [{ s: go, lane: 1, open: 0, way: 'jump', lead: 0 }, ...foot(two.steps[0]!.s, next[0]!)];
    two.rows[0] = arc(c, go, far(last.name), t);
    return join(one, two);
  },

  /** Something hung low over what she is running along. */
  under(c, s) {
    const set = c.side.ride!.reduce((a, b) => (b.length > a.length ? b : a));
    const plan = row(c, s, set);
    const first = plan.parts[0]!;
    const last = plan.parts.at(-1)!;
    const h = far(last.name);
    const name = c.rng.pick(c.side.duck.filter((k) => kind(k).l < 1.7));
    const l = kind(name).l + 0.18;
    const at = first.s - kind(first.name).l + ON + c.v * (c.react + DOWN) + l;
    // only if there is enough of it to come down on, and to stand up on again
    if (at + l + 0.5 > last.s + kind(last.name).l) return plan;
    plan.parts.push({ name, s: at, y: h });
    plan.steps.push({ s: at, lane: 1, open: 0, way: 'slide', lead: l / c.v + DOWN });
    plan.rows = [plan.rows[0]!, [-1.8, -0.6, 0.6, 1.8].map((d) => [at + d, h + 0.42])];
    plan.free = Math.max(plan.free, s + c.v * SLIDE_TIME);
    return plan;
  },

  oncoming(c, s) {
    const at = s + (c.v * c.air) / 2;
    const name = c.rng.pick(c.side.oncoming!);
    return { parts: [{ name, s: at, y: 0 }], steps: [{ s: at, lane: 1, open: 0, way: 'jump', lead: c.air / 2 }], rows: [arc(c, s, 0, c.air)], free: s + c.v * c.air };
  },
};

/** Things standing end to end, to be got up on from `s`. Or, if it is known where they begin, from `a`. */
function row(c: Pace, s: number, set: readonly KindName[], a = s + c.v * flight(c, near(set[0]!)) - ON): Plan {
  const parts: Plan['parts'] = [];
  let end = a;
  for (const name of set) {
    parts.push({ name, s: end + kind(name).l, y: 0 });
    end += kind(name).l * 2;
  }
  const h = near(set[0]!);
  const t = flight(c, h);
  const over = (at: number) => {
    const p = parts.findLast((q) => q.s - kind(q.name).l <= at)!;
    return topOf({ kind: kind(p.name), s: p.s, y: 0 }, at) + 0.9;
  };
  return { parts, steps: [{ s: a, lane: 1, open: 0, way: 'ride', lead: t - ON / c.v }, ...foot(a, set[0]!)], rows: [arc(c, s, 0, t), ...line(a + ON + 1.4, end - 0.4, over)], free: end + c.v * fall(c, far(set.at(-1)!)) };
}

/** Lays out a stretch to be seen from the side: one piece after another, each of them known to work, with time between them to see what is next. */
export function buildCourse(spec: CourseSpec, stage: Pick<Stage, 'place'>, rng: Rng, v: number, day: number, ground: (s: number) => number): Level {
  const easy = ease(day);
  const { side } = spec;
  const length = spec.lead + spec.tail + v * spec.seconds;
  const end = length - spec.tail;
  const obstacles: Obstacle[] = [];
  const pickups: Pickup[] = [];
  const path: Step[] = [];
  const c: Pace = { v, air: leapTimeAt(v), react: lerp(0.15, 0.34, easy), day, rng, side };

  const tick = (s: number, y: number, coffee = false) => {
    const prop = stage.place(coffee ? 'coffee' : 'tick', s, 0, { y: y + ground(s), scale: coffee ? 1.5 : 1.25, inst: [0.5, 0, 0, 1] }, 'solid', true);
    pickups.push({ s, x: 0, y, coffee, taken: false, prop });
  };
  const build = (p: Plan) => {
    for (const { name, s, y } of p.parts) {
      const k = kind(name);
      // what comes the other way sets off just far enough off to meet her where it should
      const { at, wakeAt } = inWay(k, s, v);
      const props = k.put(stage as Stage, at, 0, rng);
      for (const q of props) {
        q.y += ground(at) + y;
        q.inst[3] = 1;
      }
      obstacles.push({ kind: k, name, s: at, s0: s, x: 0, y, lane: 1, props, awake: !k.move, wakeAt, hit: false, passed: false, touch: 0 });
      p.free = Math.max(p.free, k.move ? at + k.l + 2 : 0);
    }
    path.push(...p.steps);
  };

  const script = [...(side.script?.(day) ?? [])];
  const choice = (Object.entries(side.pieces) as [PieceName, number][]).filter(([n]) => FROM[n] <= day);
  let at = spec.lead + easy * 0.8 * v;
  let last: PieceName | '' = '';
  let sinceCoffee = 0;
  for (let tries = 0; tries < 9; ) {
    const prog = clamp(at / length);
    const run = path.length ? Math.max(c.react, between(day, prog) * 1.12 - c.air) * rng.range(0.85, 1.2) : 0;
    const name: PieceName = script[0] ?? rng.weighted(choice.filter(([n]) => n !== last || choice.length < 2));
    const plan = PIECES[name](c, at + run * v);
    const from = Math.min(...plan.parts.map((p) => p.s - kind(p.name).l));
    const skip = spec.clear?.find(([a, b]) => plan.free > a && from < b);
    if (skip) {
      at = Math.max(at, skip[1]);
      tries++;
      continue;
    }
    if (plan.free > end) {
      // no room for that: something shorter might still fit
      if (script.length) script.length = 0;
      tries++;
      continue;
    }
    tries = 0;
    script.shift();
    build(plan);
    // little clocks trace the way through: always when she is up on something, and mostly otherwise
    if (name === 'ride' || name === 'convoy' || name === 'islands' || rng.chance(0.42 + 0.58 * easy)) for (const r of plan.rows) for (const [s, y] of r) tick(s, y);
    sinceCoffee += (plan.free - at) / v;
    at = plan.free;
    last = name;
    if (sinceCoffee > lerp(11, 16, tight(day, prog)) * (1 - 0.6 * easy) && !script.length && at + 0.9 * v < end && rng.chance(0.6)) {
      tick(at + 0.3 * v, 0.75, true);
      sinceCoffee = 0;
      at += 0.45 * v;
    }
  }
  // something to follow where there is nothing in the way, such as down the stairs
  for (const [a, b] of spec.clear ?? []) for (const r of line(a + 3, b - 2.5, () => 0.9)) for (const [s, y] of r) tick(s, y);
  obstacles.sort((a, b) => a.s - b.s);
  pickups.sort((a, b) => a.s - b.s);
  path.sort((a, b) => a.s - b.s);
  return { length, obstacles, pickups, path };
}
