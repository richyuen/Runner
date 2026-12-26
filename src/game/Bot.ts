import type { Level } from './Level';
import type { Player } from './Player';

/** Follows the route the generator knows to be safe. Proves levels can be finished, and plays the demo. */
export class Bot {
  /** Chance of fluffing any one move, 0..1. Lets tests stand in for players of every standard. */
  slip = 0;
  /** Seconds it takes to see what to do next, once the last thing is out of the way: up to half as long again, or as little as half. */
  think = 0;
  private wait = 0;
  private i = 0;
  private judged = -1;
  private fluffed = false;
  private did = -1;

  reset() {
    this.i = 0;
    this.judged = this.did = -1;
  }

  /** `real`: seconds since the last call, by the clock on the wall. Slow motion gives people time to think. */
  drive(p: Player, level: Level, real: number) {
    const path = level.path;
    while (this.i < path.length && path[this.i]!.s < p.s - (path[this.i]!.lead === undefined ? 0.3 : 0.9)) this.i++;
    const q = path[this.i];
    if (!q) return;
    if (this.judged !== this.i) {
      this.judged = this.i;
      this.fluffed = Math.random() < this.slip;
      this.wait = this.think * (0.5 + Math.random());
    }
    this.wait -= real;
    if (this.fluffed || this.wait > 0) return;
    const eta = (q.s - p.s) / Math.max(6, p.speed);
    if (q.lead !== undefined) {
      // one press for each, though the next may be due before she is past the last
      const n = path.findIndex((r, i) => i >= this.i && i > this.did && !(r.low && p.y > 0.3));
      const r = path[n];
      if (!r || !p.footed || (r.s - p.s) / Math.max(6, p.speed) > r.lead!) return;
      this.did = n;
      if (r.way === 'slide') p.down();
      else p.up();
      return;
    }
    // wait until whatever she just passed is behind her before stepping across
    if (p.lane !== q.lane && eta < 0.62 && p.s > q.open) p.move(Math.sign(q.lane - p.lane));
    if ((q.way === 'jump' || q.way === 'bounce') && p.grounded && eta < p.airTime * 0.46 && p.lane === q.lane) p.up();
    if (q.way === 'slide' && p.sliding < eta + 0.1 && eta < 0.2) p.down();
  }
}
