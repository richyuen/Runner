import type { Pipeline } from './Pipeline';

/** Frames to average over before deciding anything. */
const WINDOW = 50;
/** Below this many frames a second the picture gets smaller. */
const FLOOR = 50;
const LEAST = 0.45;

/** Keeps things moving on slower machines by drawing the picture a little smaller. It is all smears anyway. */
export class Governor {
  private sum = 0;
  private n = 0;
  /** Size and speed before the last cut, while waiting to see whether it did any good. */
  private trial: { scale: number; fps: number } | null = null;
  private rest = 0;
  private good = 0;
  private patience = 12;

  constructor(private pipe: Pick<Pipeline, 'scale'>, private refit: () => void) {}

  /** Call once a frame with the time since the last one, in seconds. */
  frame(dt: number) {
    // a tab coming back, or somebody dragging a window: not the picture's fault
    if (dt > 0.12) return;
    this.sum += dt;
    if (++this.n < WINDOW) return;
    const fps = this.n / this.sum;
    this.sum = this.n = 0;
    const { trial } = this;
    this.trial = null;
    if (trial && fps < trial.fps * 1.08) {
      // no better: something else sets the pace, such as a phone saving its battery. Have the pixels back
      this.size(trial.scale);
      this.rest = 40;
    } else if (this.rest > 0) this.rest--;
    else if (fps < FLOOR && this.pipe.scale > LEAST) {
      this.trial = { scale: this.pipe.scale, fps };
      this.good = 0;
      this.size(Math.max(LEAST, this.pipe.scale * Math.min(0.9, Math.max(0.7, Math.sqrt(fps / 60)))));
    } else if (fps > 57 && this.pipe.scale < 1 && ++this.good >= this.patience) {
      // whatever was slowing it down may have gone; try again, but less and less often
      this.good = 0;
      this.patience *= 2;
      this.size(Math.min(1, this.pipe.scale / 0.85));
    }
  }

  private size(scale: number) {
    this.pipe.scale = scale;
    this.refit();
  }
}
