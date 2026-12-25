import type { Level } from './Level';
import type { Player } from './Player';

/** Follows the route the generator knows to be safe. Proves levels can be finished, and plays the demo. */
export class Bot {
  private i = 0;

  reset() {
    this.i = 0;
  }

  drive(p: Player, level: Level) {
    const path = level.path;
    while (this.i < path.length && path[this.i]!.s < p.s - 0.3) this.i++;
    const q = path[this.i];
    if (!q) return;
    const eta = (q.s - p.s) / Math.max(6, p.speed);
    // wait until whatever she just passed is behind her before stepping across
    if (p.lane !== q.lane && eta < 0.62 && p.s > q.open) p.move(Math.sign(q.lane - p.lane));
    if ((q.way === 'jump' || q.way === 'bounce') && p.grounded && eta < p.airTime * 0.46 && p.lane === q.lane) p.up();
    if (q.way === 'slide' && p.sliding <= 0 && eta < 0.2) p.down();
  }
}
