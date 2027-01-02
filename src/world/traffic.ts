import { clamp, easeInOut, type Rng } from '../core/math';
import type { Placed, Stage } from './Stage';

/** Seconds that it takes to move up by one place, if it can be called that, and until whoever is behind has noticed. */
const MOVE = 1.15;
const NOTICE = 0.3;
/** How far its nose comes up when it sets off, and goes down again when it finds that this was all. */
const PITCH = 0.016;

/** Ordinary cars by how long they are. Those that are low enough can be come down on. */
export const LOW = [['r_saloon', 4.62, 4], ['r_taxi', 4.62, 2.6], ['r_wagon', 4.36, 2.4]] as const;
export const ALL = [...LOW, ['r_loaf', 4.14, 2], ['r_flatbed', 5.36, 1.3]] as const;
type Make = (typeof ALL)[number];

/**
 * Nose to tail from one place to another, as many as there is room for, the one in front first. Every car there is
 * moves now and then, and has its own lights, so all of them are laid out to be written afresh in every frame.
 * `room`: how much there is on top of that in front of the first one, and of the next after every so many of them.
 */
export function cars(st: Stage, from: number, to: number, x: number, y: number, rng: Rng, { room = 0, every = 1e3, makes = LOW as readonly Make[], turned = false } = {}): Placed[] {
  const row: Make[] = [];
  let left = to - from - 0.3;
  for (;;) {
    const make = rng.weighted(makes.map((m) => [m, m[2]] as const));
    const need = make[1] + 0.3 + (row.length % every ? 0 : room);
    if (left < need) break;
    row.push(make);
    left -= need;
  }
  const gap = 0.3 + left / (row.length + 1);
  const way = turned ? -1 : 1;
  let s = turned ? from : to;
  return row.map(([prop, long], i) => {
    if (i % every === 0) s -= way * room;
    const at = s - way * (gap + long / 2);
    s -= way * (gap + long);
    return st.place(prop, at, x + rng.range(-0.1, 0.1), { y, ry: (turned ? Math.PI : 0) + rng.range(-0.03, 0.03) }, 'solid', 'many');
  });
}

interface Car {
  q: Placed;
  /** Where it was, how far it is going and how far through that it is, 0..1. */
  s: number;
  by: number;
  t: number;
}

/** A line of them. Here and there is room for one of them to move up, and then for the next, and so on all the way down it. */
export class Line {
  private cars: Car[];
  private waves: { i: number; t: number; on: boolean }[] = [];
  private way: 1 | -1;

  /** `room` and `every`: the same as they were laid out with. */
  constructor(row: readonly Placed[], private room: number, every = 1e3, turned = false) {
    this.way = turned ? -1 : 1;
    this.cars = row.map((q) => ({ q, s: q.s, by: 0, t: 1 }));
    for (let i = 0; i < row.length; i += every) this.waves.push({ i, t: 0, on: false });
  }

  /** `near`: how close she has to be for it to begin. `go`: one of them sets off. */
  update(dt: number, s: number, near: number, go: (q: Placed, way: number) => void) {
    for (const w of this.waves) {
      if (w.i >= this.cars.length) continue;
      if (!w.on && this.cars[w.i]!.q.s > s + near) continue;
      w.on = true;
      w.t -= dt;
      while (w.t <= 0 && w.i < this.cars.length) {
        const c = this.cars[w.i++]!;
        c.s = c.q.s;
        c.by = this.room * this.way;
        c.t = 0;
        w.t += NOTICE;
        go(c.q, this.way);
      }
    }
    for (const c of this.cars) {
      if (c.t >= 1) continue;
      c.t = clamp(c.t + dt / MOVE);
      c.q.s = c.s + c.by * easeInOut(c.t);
      // off the brake, and straight back on it
      c.q.inst[1] = c.t < 0.5 ? 0 : 1;
      c.q.rx = PITCH * (Math.sin(Math.PI * clamp(c.t / 0.4)) - 1.4 * Math.sin(Math.PI * clamp((c.t - 0.5) / 0.5)));
    }
  }
}
