import { clamp, lerp, type Rng } from '../core/math';
import type { Placed, Stage } from '../world/Stage';
import { cars } from '../world/traffic';
import { ease, gap as between, tight } from './days';
import { CREEP, KINDS, type Kind, type KindName, ROOF, type Way } from './kinds';
import { airTimeAt, type Player } from './Player';

export interface Obstacle {
  kind: Kind;
  name: KindName;
  s: number;
  /** Where it was generated; movers drift away from here once they wake up. */
  s0: number;
  x: number;
  /** How far off the ground it stands or hangs, on top of what its kind says. */
  y: number;
  lane: number;
  props: Placed[];
  awake: boolean;
  /** Player position at which it starts to move. */
  wakeAt: number;
  hit: boolean;
  passed: boolean;
  /** Seconds since she first touched it: a late press still counts for a moment. */
  touch: number;
}

export interface Pickup {
  s: number;
  x: number;
  y: number;
  coffee: boolean;
  taken: boolean;
  prop: Placed;
}

/** One step of a way through that is known to work. */
export interface Step {
  s: number;
  lane: number;
  /** From here on it is safe to step across. */
  open: number;
  way: Way | null;
  /** How many seconds before she gets there to do it, where that is not simply a matter of the middle of the leap. */
  lead?: number;
  /** Only if she is on the ground, having missed whatever was meant to bring her here higher up. */
  low?: boolean;
}

export type Row = readonly [gap: number, left: KindName | null, middle: KindName | null, right: KindName | null, lane: number];

export interface LevelSpec {
  kinds: readonly KindName[];
  spacing: number;
  /** Seconds of running at cruise speed. */
  seconds: number;
  /** Metres at the start and end kept clear. */
  lead: number;
  tail: number;
  /** Rows placed before the random ones: seconds since the last, what goes in each lane, lane to take. */
  script?: readonly Row[];
  /** How crowded the unsafe lanes are, 0..1 */
  fill: number;
  /** Fill the space between rows with people wherever she has no business being. */
  pack?: boolean;
  /** How much more often than elsewhere there is something to leap over in her own lane, 0..1 */
  leaps?: number;
  /** From here on there are only cars wherever she has no business being, and nothing to run on. */
  low?: number;
}

export interface Level {
  length: number;
  obstacles: Obstacle[];
  pickups: Pickup[];
  path: Step[];
}

/** The shortest thing there is that can stand between two holes, and that she can run along the top of. */
export const SHORTEST = 5.3;

/** Movers set off when she is this close, so they always meet her where the generator meant them to. */
const WAKE = 62;

/** Where to start something off so that it meets her at `s`, and how far along she is when it sets off. */
export function inWay(kind: Kind, s: number, speed: number) {
  if (!kind.move) return { at: s, wakeAt: -1 };
  const at = s + (kind.move * WAKE) / (speed + kind.move);
  // too near the start for a full run-up: set off with her instead
  return at < WAKE ? { at: s + (kind.move * s) / speed, wakeAt: 0 } : { at, wakeAt: at - WAKE };
}

/**
 * Traffic keeps time with her rather than with the clock. Coffee and stumbles would otherwise have her meet it
 * somewhere else than the generator meant her to, and perhaps with no way round.
 */
export function drift(o: Obstacle, p: Player, dt: number) {
  o.s -= (o.kind.move ?? 0) * dt * clamp(p.speed / p.cruise, 0, 1.5);
}

/**
 * Lays out a zone so that a way through always exists. It walks a safe lane down the street,
 * decides what she must do there, then fills the other lanes with trouble.
 */
export function buildLevel(spec: LevelSpec, stage: Pick<Stage, 'place'>, rng: Rng, speed: number, day: number, ground: (s: number) => number): Level {
  const easy = ease(day);
  const length = spec.lead + spec.tail + speed * spec.seconds;
  const end = length - spec.tail;
  const obstacles: Obstacle[] = [];
  const pickups: Pickup[] = [];
  const path: Step[] = [];
  const usable = spec.kinds.filter((k) => ((KINDS[k] as Kind).day ?? 1) <= day);
  const pool = (test: (k: Kind) => unknown) => usable.map((k) => [k, KINDS[k].weight] as const).filter(([k, w]) => w > 0 && test(KINDS[k]));
  const pools: Record<Exclude<Way, 'ride'>, (readonly [KindName, number])[]> = {
    jump: pool((k) => k.way === 'jump'),
    slide: pool((k) => k.way === 'slide' && k.span !== 'full'),
    block: pool((k) => k.way === 'block'),
    bounce: pool((k) => k.way === 'bounce'),
  };
  const across = { jump: pool((k) => k.way === 'jump' && !k.move), slide: pool((k) => k.way === 'slide' && k.span) };
  /** How far along each lane is already taken. */
  const busy = [0, 0, 0];
  /** And where there was last nothing to stand on in it. */
  const edge = [-99, -99, -99];
  const fits = (k: Kind, near: number, lane: number) => !k.deep || near > edge[lane]! + SHORTEST;
  const xOf = (lane: number) => (lane - 1) * spec.spacing;

  const put = (name: KindName, s: number, lane: number) => {
    const kind = KINDS[name] as Kind;
    const x = kind.span === 'full' ? 0 : xOf(lane);
    // start it off just far enough away that it meets her at s
    const { at, wakeAt } = inWay(kind, s, speed);
    if (kind.move) busy[lane] = Math.max(busy[lane]!, Math.max(at, s) + kind.l + 3);
    const props = kind.put(stage as Stage, at, x, rng);
    const y = ground(at);
    for (const p of props) {
      p.y += y;
      p.inst[3] = 1;
    }
    obstacles.push({ kind, name, s: at, s0: s, x, y: 0, lane, props, awake: !kind.move, wakeAt, hit: false, passed: false, touch: 0 });
    // how much road goes by while she gets from one end of it to the other
    const pass = (2 * kind.l * speed) / (speed + (kind.move ?? 0));
    for (let l = 0; l < 3; l++) if (l === lane || kind.span === 'full') busy[l] = Math.max(busy[l]!, s - kind.l + pass);
    if (kind.deep) edge[lane] = s + kind.l;
  };
  const tick = (s: number, lane: number, y: number, coffee = false) => {
    const prop = stage.place(coffee ? 'coffee' : 'tick', s, xOf(lane), { y: y + ground(s), scale: coffee ? 1.35 : 1.05, inst: [0.5, 0, 0, 0] }, 'solid', true);
    pickups.push({ s, x: xOf(lane), y, coffee, taken: false, prop });
  };

  /** Four quarter-seconds in a row, tracing the move the row asks for. */
  const trail = (from: number, to: number, lane: number, way: Way | null) => {
    if (way === 'jump' || way === 'bounce') {
      const half = (airTimeAt(speed) * speed) / 2;
      for (let i = 0; i < 4; i++) {
        const u = (i - 1.5) / 2.1;
        tick(to + u * half, lane, 0.85 + 1.25 * (1 - u * u));
      }
    } else if (way === 'slide') for (let i = 0; i < 4; i++) tick(to + (i - 1.2) * 1.35, lane, 0.42);
    else {
      const a = Math.max(from + 2, to - speed * 0.3);
      for (let i = 0; i < 4; i++) tick(lerp(a, to + 1.5, i / 3), lane, 0.85);
    }
  };

  let s = spec.lead + easy * 0.8 * speed;
  let lane = 1;
  let sinceCoffee = 0;
  let prev = 0;
  let sinceWide = 0;
  let sinceTrail = 0;

  for (const [gap, a, b, c, to] of spec.script ?? []) {
    s += gap * speed;
    const open = Math.max(prev + 2.4, busy[to]! + 0.6);
    const cells = [a, b, c];
    const full = cells.find((k) => k && (KINDS[k] as Kind).span === 'full');
    if (full) put(full, s, 1);
    else cells.forEach((k, l) => k && put(k, k === 'r_hole' ? s + KINDS[k].l - 0.6 : s, l));
    const k = full ?? cells[to];
    const way = k ? KINDS[k].way : null;
    trail(prev, s, to, way);
    path.push({ s, lane: to, open, way });
    lane = to;
    prev = s;
  }

  for (;;) {
    const prog = clamp(s / length);
    // rows close up as the days go by, and towards the end of each stretch
    const hard = tight(day, prog);
    const gap = between(day, prog) * rng.range(0.9, 1.16);
    s += gap * speed;
    // never ask for the next move while she is still in the air from the last one
    const last = path[path.length - 1]?.way;
    if (last === 'jump' || last === 'bounce') s = Math.max(s, prev + (airTimeAt(speed) * (last === 'bounce' ? 1.12 : 1) + 0.07) * speed);
    if (s > end) break;
    sinceWide++;
    sinceTrail++;

    // full-width rows: no way round, only over or under
    if (sinceWide > 3 && rng.chance(0.27 * (1 - 0.4 * easy)) && Math.max(...busy) < s - speed * 0.2) {
      const way = across.slide.length && (rng.chance(0.5) || !across.jump.length) ? 'slide' : 'jump';
      const set = across[way];
      if (set.length) {
        const k = rng.weighted(set);
        const free = Math.max(prev + 2.4, ...busy.map((b) => b + 0.6));
        if ((KINDS[k] as Kind).span === 'full') put(k, s, 1);
        else for (let l = 0; l < 3; l++) put(way === 'jump' ? rng.weighted(set.filter(([n]) => fits(KINDS[n], s - KINDS[n].l, l))) : k, s, l);
        lane = clamp(lane + (rng.chance(0.4) ? rng.int(-1, 1) : 0), 0, 2);
        if (rng.chance(0.6 + 0.4 * easy)) trail(prev, s, lane, way);
        path.push({ s, lane, open: free, way });
        prev = s;
        sinceWide = 0;
        continue;
      }
    }

    // otherwise pick the next safe lane: usually somewhere else, never through something long
    // she needs time to step across once the new lane is clear, but none to stay where she is
    const open = [0, 1, 2].filter((l) => Math.abs(l - lane) <= 1 && busy[l]! < s - speed * (l === lane ? 0.2 : 0.36));
    if (!open.length) continue;
    const moves = open.filter((l) => l !== lane);
    const to = moves.length && rng.chance(0.72) ? rng.pick(moves) : rng.pick(open);
    // a sidestep and a leap in one breath is for later on, and so is finding out what taxis are good for
    const both = to === lane || !rng.chance(easy);
    const r = both ? rng.next() : 1;
    const { leaps = 0 } = spec;
    const act: Exclude<Way, 'ride'> | null = r < 0.22 + leaps && pools.jump.length ? 'jump' : r < 0.36 + leaps && pools.slide.length ? 'slide' : r < 0.47 + leaps && day > 1 && pools.bounce.length ? 'bounce' : null;
    const from = Math.max(prev + 2.4, busy[to]! + 0.6);
    const fill = clamp(spec.fill * (1 - 0.35 * easy) + hard * 0.25);
    for (let l = 0; l < 3; l++) {
      if (busy[l]! > s - 2) continue;
      if (l === to) {
        if (act) put(rng.weighted(pools[act].filter(([n]) => fits(KINDS[n], s - KINDS[n].l, l))), s, l);
        continue;
      }
      // the lane she is leaving is always filled, or there would be no reason to go
      if (l !== lane && !rng.chance(fill)) continue;
      const q = rng.next();
      const way: Exclude<Way, 'ride'> = q < 0.62 || (l === lane && to !== lane) ? 'block' : q < 0.76 && pools.jump.length ? 'jump' : q < 0.86 && pools.slide.length ? 'slide' : pools.bounce.length ? 'bounce' : 'block';
      const list = pools[way].filter(([k]) => s + KINDS[k].l * 2 < end && fits(KINDS[k], s - 0.6, l));
      if (!list.length) continue;
      const k = rng.weighted(list);
      const long = (KINDS[k] as Kind).l;
      // long things are placed by their near end
      put(k, s + (long > 1.2 ? long - 0.6 : 0), l);
    }
    sinceCoffee += gap;
    if (sinceCoffee > lerp(12, 17, hard) * (1 - 0.6 * easy) && !act && rng.chance(0.5)) {
      tick(s, to, 0.55, true);
      sinceCoffee = 0;
    } else if (sinceTrail > (day > 1 ? 1 : 0) && rng.chance(0.62 + 0.38 * easy)) {
      trail(prev, s, to, act);
      sinceTrail = 0;
    }
    path.push({ s, lane: to, open: from, way: act });
    lane = to;
    prev = s;
  }
  if (spec.pack)
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i]!;
      const b = path[i + 1]!;
      for (let l = 0; l < 3; l++) {
        if (l === a.lane || l === b.lane) continue;
        const mine = obstacles.filter((o) => o.lane === l || o.kind.span === 'full');
        // nobody can be in this lane if the last row closed it; otherwise leave her time to get out
        const shut = mine.some((o) => Math.abs(o.s0 - a.s) < 1.5 && o.kind.way === 'block');
        for (let s = shut ? a.s + 2 : lerp(a.s, b.s, 0.5); s < b.s - 2; s += rng.range(1.5, 2.3) * (1 + easy)) if (!mine.some((o) => (o.kind.move ? s > a.s - 2 && o.s0 > a.s - 6 && o.s0 < b.s + 14 : Math.abs(o.s - s) < o.kind.l + 0.9))) put(rng.chance(0.5) ? 'crowd2' : 'crowd3', s, l);
      }
    }
  if (spec.low !== undefined) for (const lane of [0, 1, 2]) for (const [from, to] of idle(path, lane, spec.low)) sink(obstacles, lane, from, to, xOf(lane), stage as Stage, rng);
  obstacles.sort((a, b) => a.s - b.s);
  pickups.sort((a, b) => a.s - b.s);
  return { length, obstacles, pickups, path };
}

/** From where to where the way through never comes near a lane: from the last thing that made her leave it to the one before the next that sends her back. */
function idle(path: readonly Step[], lane: number, start: number) {
  const out: [number, number][] = [];
  let from: number | null = path[0]?.lane === lane ? null : start;
  path.forEach((a, i) => {
    const b = path[i + 1];
    if (b && a.lane !== lane && b.lane !== lane) from ??= a.s;
    else if (from !== null) {
      out.push([from, a.s]);
      from = null;
    }
  });
  return out;
}

/** The fewest cars that are worth looking down at, and the most before something big has to stand among them again. */
const FEW = 10.9;
const MANY = 38;
/** How much street the big one gets. */
const BIG = [6.4, 11.8] as const;

/** Takes away the roofs in one lane from here to there, and whatever stood on them. Where people are crossing the street it leaves room for them. */
function sink(obstacles: Obstacle[], lane: number, from: number, to: number, x: number, stage: Stage, rng: Rng) {
  const near = (o: Obstacle) => o.s - o.kind.l;
  const far = (o: Obstacle) => o.s + o.kind.l;
  const mine = obstacles.filter((o) => o.lane === lane && !o.kind.span);
  const crossings = new Set(mine.filter((o) => o.name === 'r_gap' && obstacles.filter((q) => q.name === 'r_gap' && Math.abs(q.s - o.s) < 0.1).length === 3));
  const holes = mine.filter((o) => o.kind.deep);
  let a = from - 0.6;
  let b = to - 1.5;
  // a hole that there is already, somewhere along here, becomes part of it
  for (const o of holes) if (!crossings.has(o) && near(o) > a - 1.5 && near(o) < to + 0.5) b = Math.max(b, far(o));
  const all = b;
  // and between it and the one before or after it there has to be room for something to stand
  for (const o of holes) {
    if (far(o) < a + 1) a = Math.max(a, far(o) + SHORTEST);
    if (near(o) > all) b = Math.min(b, near(o) - SHORTEST);
  }
  const parts: [number, number][] = [];
  let at = a;
  const cuts = [...crossings].filter((o) => far(o) > a && near(o) < b).sort((p, q) => p.s - q.s);
  for (const o of [...cuts, null]) {
    const end = o ? near(o) : b;
    while (end - at > FEW) {
      const left = end - at;
      const long = left > MANY ? Math.min(rng.range(0.45, 1) * MANY, left - BIG[0]) : left;
      parts.push([at, at + long]);
      at += long + rng.range(...BIG);
    }
    if (o) at = far(o);
  }
  if (!parts.length) return;
  // what is left standing among them had better have nothing on it that would not fit
  for (const o of mine) {
    if (crossings.has(o) || far(o) < a - 0.2 || near(o) > all + 0.2) continue;
    for (const c of o.props) c.hidden = true;
    obstacles.splice(obstacles.indexOf(o), 1);
  }
  for (const [p, q] of parts) {
    const s = (p + q) / 2;
    const props = cars(stage, p, q, x, -ROOF, rng, { room: CREEP });
    for (const c of props) c.inst[3] = 1;
    obstacles.push({ kind: { ...KINDS.r_hole, l: (q - p) / 2 }, name: 'r_hole', s, s0: s, x, y: 0, lane, props, awake: true, wakeAt: -1, hit: false, passed: false, touch: 0 });
  }
}
