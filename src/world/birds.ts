import type { Rng } from '../core/math';
import type { Placed, Stage } from './Stage';

/** Beats of a wing per second: as fast as it will go to begin with. */
const FLAP = [15, 9] as const;
/** How long it takes them to be out of anybody's way, in seconds. */
const AWAY = 2.6;

interface Bird {
  sit: Placed;
  /** With its wings up, and with its wings down. */
  wings: readonly [Placed, Placed];
  /** Seconds before it has noticed, and after that how long it has been in the air. */
  t: number;
  /** Metres a second along the road, across it, and up. */
  vs: number;
  vx: number;
  vy: number;
  from: readonly [s: number, x: number];
}

/** Pigeons. They are in nobody's way, and they are gone by the time anybody gets there. */
export class Flock {
  private birds: Bird[] = [];
  private up = false;

  /** `on`: how fast they go along the road, which is not quite as fast as she does. */
  constructor(st: Stage, rng: Rng, readonly s: number, x: number, n: number, spread: readonly [along: number, across: number] = [1.3, 0.8], on: readonly [number, number] = [5, 11]) {
    for (let i = 0; i < n; i++) {
      const from = [s + rng.range(-1, 1) * spread[0], x + rng.range(-1, 1) * spread[1]] as const;
      const ry = rng.range(0, 6.28);
      const scale = rng.range(1, 1.3);
      const inst: [number, number, number, number] = [rng.next() * 0.99, 0, rng.range(0, 0.3), 0];
      const [sit, a, b] = ['r_bird', 'r_bird_up', 'r_bird_down'].map((q) => st.place(q, from[0], from[1], { ry, scale, inst }, 'solid', true)) as [Placed, Placed, Placed];
      a.hidden = b.hidden = true;
      // away from the middle of it
      const out = Math.sign(from[1] - x + rng.range(-0.3, 0.3)) || 1;
      this.birds.push({ sit, wings: [a, b], t: -rng.range(0, 0.16), vs: rng.range(...on), vx: out * rng.range(1.6, 5.5), vy: rng.range(3.6, 6), from });
    }
  }

  /** Something has made them jump, and it is coming along at `x`: whoever is in its way had better be quick. True if they were still there to do so. */
  scare(x?: number) {
    if (this.up) return false;
    if (x !== undefined)
      for (const b of this.birds) {
        const off = b.from[1] - x;
        const near = Math.max(0, 1 - Math.abs(off) / 2.2);
        b.vx = (Math.abs(off) < 0.5 ? Math.sign(b.vx) : Math.sign(off)) * (Math.abs(b.vx) + 4 * near);
      }
    return (this.up = true);
  }

  /** Back to where they were, or a long way off. */
  settle(here: boolean) {
    this.up = !here;
    for (const b of this.birds) {
      b.t = here ? -Math.abs(b.t % 0.16) : AWAY;
      b.sit.hidden = !here;
      b.wings[0].hidden = b.wings[1].hidden = true;
    }
  }

  update(dt: number) {
    if (!this.up) return;
    for (const b of this.birds) {
      if (b.t >= AWAY) continue;
      b.t += dt;
      if (b.t <= 0) continue;
      b.sit.hidden = true;
      const gone = b.t >= AWAY;
      // it takes a hop and two strokes to get going
      const go = b.t + 0.16 * (Math.exp(-b.t / 0.16) - 1);
      const beat = b.t * (b.t < 0.5 ? FLAP[0] : FLAP[1]) * 2 + b.from[0];
      const k = Math.floor(beat) % 2;
      for (const [i, q] of b.wings.entries()) {
        q.hidden = gone || i !== k;
        q.s = b.from[0] + b.vs * go;
        q.x = b.from[1] + b.vx * go;
        q.y = b.vy * go + 0.06 * (i ? 1 : -1);
        q.ry = Math.atan2(-b.vx, b.vs);
        q.rx = 0.45 * Math.exp(-b.t * 1.2);
        q.rz = -0.06 * b.vx * Math.exp(-b.t);
      }
    }
  }
}
