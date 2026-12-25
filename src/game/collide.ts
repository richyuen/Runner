import type { Obstacle } from './Level';
import type { Player } from './Player';

const HALF_W = 0.2;
const HALF_L = 0.18;
/** How much of a low obstacle she can clip with her heels and get away with. */
const HEEL = 0.24;

export type Contact = 'none' | 'over' | 'under' | 'top' | 'hit';

/** Where she is relative to one obstacle over the last step of movement. */
export function contact(p: Player, o: Obstacle): Contact {
  const k = o.kind;
  const near = o.s - k.l - HALF_L;
  const far = o.s + k.l + HALF_L;
  if (p.s < near || p.prevS > far) return 'none';
  if (Math.abs(o.x - p.x) > k.w + HALF_W) return 'none';
  if (p.y >= k.y1 - HEEL) return 'over';
  if (k.way === 'bounce' && p.y > 0.62) return 'top';
  if (p.y + p.height <= k.y0 + 0.05) return 'under';
  return 'hit';
}
