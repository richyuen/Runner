import type { Obstacle } from './Level';
import { LEDGE, type Player } from './Player';
import { topOf } from './side';

const HALF_W = 0.2;
const HALF_L = 0.18;
/** How much of a low obstacle she can clip with her heels and get away with. */
const HEEL = 0.24;
/** And how much of her foot has to be on the edge of a roof. */
const TOE = 0.25;

/** `ledge`: not high enough, but near enough to the top of it to get a hand on. */
export type Contact = 'none' | 'over' | 'under' | 'top' | 'ledge' | 'hit';

/** Over somewhere that there is nothing to stand on, or will be `soon` metres from here. */
export const over = (o: Obstacle, s: number, x: number, soon = 0) => s > brink(o) - soon && s < verge(o) && Math.abs(o.x - x) < o.kind.w + HALF_W;
/** Where that begins for her, and where it is over. */
const brink = (o: Obstacle) => o.s - o.kind.l + TOE;
export const verge = (o: Obstacle) => o.s + o.kind.l - TOE;

/** Where she is relative to one obstacle over the last step of movement. */
export function contact(p: Player, o: Obstacle): Contact {
  const k = o.kind;
  if (k.deep) {
    if (!over(o, p.s, p.x)) return 'none';
    return p.grounded || p.y < 0 ? 'hit' : 'over';
  }
  const near = o.s - k.l - HALF_L;
  const far = o.s + k.l + HALF_L;
  if (p.s < near || p.prevS > far) return 'none';
  if (Math.abs(o.x - p.x) > k.w + HALF_W) return 'none';
  if (k.top) {
    // off the far end of it there is nothing more to run into
    if (p.s > o.s + k.l || p.hauling) return 'none';
    const top = topOf(o, p.s);
    if (p.y >= top - HEEL) return 'over';
    if (!p.grounded && p.y >= top - LEDGE && p.vy < 4) return 'ledge';
    return k.aside || (!p.grounded && p.vy >= 4) ? 'none' : 'hit';
  }
  if (p.y >= o.y + k.y1 - HEEL) return 'over';
  if (k.way === 'bounce' && p.y > 0.62) return 'top';
  if (p.y + p.height <= o.y + k.y0 + 0.05) return 'under';
  return 'hit';
}
