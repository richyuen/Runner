import * as THREE from 'three';
import { FX } from '../render/Pipeline';
import { clamp, damp, easeIn, easeOut } from '../core/math';

/**
 * Impact: hit-stop, slow motion, shake, ink bursts, flashes and wipes. Everything decays on its own,
 * so gameplay code only ever has to say how hard something landed.
 */
export class Juice {
  /** Reduced motion: hardly any shake or roll, no flashes, and no sweeping round her. */
  calm = false;
  trauma = 0;
  late = 0;
  private stop = 0;
  private held = 1;
  private slow = 1;
  private slowT = 0;
  private slowEase = 6;
  private scale = 1;
  private burstV = 0;
  private burstRate = 7;
  private flashV = 0;
  private flashRate = 7;
  private sinceFlash = 9;
  private wipeT = -1;
  private wipeDur = 0.3;
  private wipeMid: (() => void) | null = null;
  readonly whip = new THREE.Vector2();
  invert = 0;

  shake(v: number) {
    this.trauma = clamp(this.trauma + v * (this.calm ? 0.25 : 1), 0, 1.2);
  }
  /** Time brakes, hard but never all at once, and `t` seconds later it lets go again. */
  hitstop(t: number) {
    this.stop = Math.max(this.stop, t);
  }
  /** Slow the world to `k` for `t` real seconds: `now`, or as quickly as looks smooth. */
  slowmo(k: number, t: number, ease = 6, now = false) {
    this.slow = k;
    this.slowT = t;
    this.slowEase = ease;
    if (now) this.scale = Math.min(this.scale, k);
  }
  /** Brake to `k` and stay there for as long as this is called every frame. */
  hold(k: number) {
    this.slow = k;
    this.slowT = 0.05;
    this.slowEase = 9;
  }
  burst(v: number, rate = 7) {
    this.burstV = Math.max(this.burstV, v * (this.calm ? 0.4 : 1));
    this.burstRate = rate;
  }
  /** Paper-white flash. Rate limited to stay under three a second. */
  flash(v: number, rate = 7) {
    if (this.calm || this.sinceFlash < 0.34) return;
    this.sinceFlash = 0;
    this.flashV = Math.max(this.flashV, v);
    this.flashRate = rate;
  }
  whipBy(x: number, y = 0) {
    if (!this.calm) this.whip.set(x, y);
  }
  /** Black bristled wipe across the page; `mid` runs while everything is covered. */
  wipe(dir: 1 | -1, dur: number, mid: () => void, lean = 0.35) {
    this.wipeMid?.();
    this.wipeT = 0;
    this.wipeDur = dur;
    this.wipeMid = mid;
    FX.uWipe.value.z = dir;
    FX.uWipe.value.w = lean;
  }
  get wiping() {
    return this.wipeT >= 0;
  }

  reset() {
    this.stop = this.slowT = this.trauma = this.burstV = this.invert = 0;
    this.scale = this.held = 1;
    this.whip.set(0, 0);
  }

  /** Hand the current state to the renderer. Called last, so a hit shows on the frame it lands. */
  apply() {
    FX.uBurst.value = this.burstV < 0.004 ? 0 : this.burstV;
    FX.uFlash.value = this.flashV < 0.01 ? 0 : this.flashV;
    FX.uWhip.value.copy(this.whip);
    FX.uInvert.value = this.invert > 0.5 && !this.calm ? 1 : 0;
  }

  /** Advances in real time and returns how fast game time should run this frame. */
  update(dt: number): number {
    this.sinceFlash += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.burstV = damp(this.burstV, 0, this.burstRate, dt);
    this.flashV = damp(this.flashV, 0, this.flashRate, dt);
    this.whip.multiplyScalar(Math.exp(-13 * dt));
    this.invert = Math.max(0, this.invert - dt * 9);
    if (this.wipeT >= 0) {
      const before = this.wipeT;
      this.wipeT += dt / this.wipeDur;
      const t = this.wipeT;
      FX.uWipe.value.x = -0.36 + 1.75 * easeOut(clamp(t / 0.5), 2);
      FX.uWipe.value.y = -0.36 + 1.75 * easeIn(clamp((t - 0.5) / 0.5), 2);
      if (before < 0.5 && t >= 0.5) {
        const f = this.wipeMid;
        this.wipeMid = null;
        f?.();
      }
      if (t >= 1) {
        this.wipeT = -1;
        FX.uWipe.value.x = FX.uWipe.value.y = -0.4;
      }
    }
    FX.uLate.value = damp(FX.uLate.value, this.late, 5, dt);

    this.held = this.stop > 0 ? damp(this.held, 0, 40, dt) : damp(this.held, 1, 25, dt);
    this.stop -= dt;
    if (this.slowT > 0) {
      this.slowT -= dt;
      this.scale = damp(this.scale, this.slow, 30, dt);
    } else this.scale = damp(this.scale, 1, this.slowEase, dt);
    return this.scale * this.held;
  }
}
