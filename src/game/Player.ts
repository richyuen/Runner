import { clamp, damp, lerp } from '../core/math';

const BUFFER = 0.17;
export const SLIDE_TIME = 0.56;

/** How long a leap lasts at a given cruise speed: quicker feet as the days speed up. */
export const airTimeAt = (cruise: number) => clamp(0.62 - (cruise - 16) * 0.0052, 0.46, 0.62);

/** Movement rules only: lanes, jumps, slides and speed. Knows nothing about obstacles or drawing. */
export class Player {
  s = 0;
  prevS = 0;
  lane = 1;
  fromLane = 1;
  x = 0;
  vx = 0;
  /** Height above the ground beneath her. */
  y = 0;
  vy = 0;
  grounded = true;
  sliding = 0;
  /** Seconds since the last lane change, take-off and slide; used to spot close shaves. */
  sinceLane = 9;
  sinceJump = 9;
  sinceSlide = 9;
  /** 0..1 progress through the current leap, for the animation. */
  airT = 0;
  airTime = 0.58;
  jumpH = 1.52;
  speed = 0;
  cruise = 20;
  /** 1 = full speed; knocked down by hits and recovers. */
  pace = 1;
  tripT = 0;
  spacing = 2.3;
  bounced = false;
  private want: 'up' | 'down' | null = null;
  private wantT = 0;

  onJump: (big: boolean) => void = () => {};
  onLand: (hard: number) => void = () => {};
  onSlide: () => void = () => {};
  onLane: (dir: number) => void = () => {};

  reset(spacing: number, cruise: number) {
    this.s = this.prevS = 0;
    this.lane = this.fromLane = 1;
    this.x = this.vx = this.y = this.vy = 0;
    this.grounded = true;
    this.sliding = this.airT = this.tripT = 0;
    this.sinceLane = this.sinceJump = this.sinceSlide = 9;
    this.pace = 1;
    this.spacing = spacing;
    this.cruise = cruise;
    this.want = null;
    this.bounced = false;
  }

  get height() {
    return this.sliding > 0 ? 0.78 : 1.62;
  }

  get tripping() {
    return this.tripT > 0;
  }

  move(dir: number) {
    const to = clamp(this.lane + dir, 0, 2);
    if (to === this.lane) return;
    this.fromLane = this.lane;
    this.lane = to;
    this.sinceLane = 0;
    this.onLane(dir);
  }

  /** Bounce back to the lane she came from. */
  shove() {
    const l = this.lane;
    this.lane = this.fromLane;
    this.fromLane = l;
    this.sinceLane = 9;
  }

  up() {
    if (this.grounded) this.jump(1);
    else {
      this.want = 'up';
      this.wantT = BUFFER;
    }
  }

  down() {
    if (this.grounded) this.slide();
    else {
      // cancel the leap and hit the deck
      this.vy = Math.min(this.vy, -this.jumpH * 13);
      this.want = 'down';
      this.wantT = 1;
    }
  }

  jump(k: number, bounce = false) {
    this.airTime = airTimeAt(this.cruise) * (bounce ? 1.12 : 1);
    this.vy = ((4 * this.jumpH) / this.airTime) * k;
    this.grounded = false;
    this.sliding = 0;
    this.airT = 0;
    this.sinceJump = 0;
    this.bounced = bounce;
    this.want = null;
    this.onJump(bounce);
  }

  slide() {
    this.sliding = SLIDE_TIME;
    this.sinceSlide = 0;
    this.want = null;
    this.onSlide();
  }

  trip(pace: number) {
    this.pace = Math.min(this.pace, pace);
    this.tripT = 0.55;
    this.sliding = 0;
  }

  update(dt: number, boost: number) {
    this.prevS = this.s;
    this.sinceLane += dt;
    this.sinceJump += dt;
    this.sinceSlide += dt;
    if (this.wantT > 0 && (this.wantT -= dt) <= 0) this.want = null;
    if (this.tripT > 0) this.tripT -= dt;
    this.pace = Math.min(1, this.pace + dt * lerp(0.75, 1.5, this.pace));
    this.speed = damp(this.speed, this.cruise * this.pace * boost, 9, dt);
    this.s += this.speed * dt;

    // Sidestep: quick off the mark, soft on arrival
    const tx = (this.lane - 1) * this.spacing;
    const d = tx - this.x;
    const top = this.spacing / 0.105;
    const v = Math.sign(d) * Math.min(top, Math.abs(d) * 21);
    const nx = this.x + v * dt;
    this.x = Math.abs(tx - nx) < 0.002 || Math.sign(tx - nx) !== Math.sign(d) ? tx : nx;
    this.vx = damp(this.vx, v, 40, dt);

    if (!this.grounded) {
      const g = (8 * this.jumpH) / (this.airTime * this.airTime);
      this.y += this.vy * dt - 0.5 * g * dt * dt;
      this.vy -= g * dt;
      this.airT = clamp(this.airT + dt / this.airTime);
      if (this.y <= 0) {
        this.y = 0;
        const hard = -this.vy;
        this.vy = 0;
        this.grounded = true;
        this.onLand(hard);
        if (this.want === 'down') this.slide();
        else if (this.want === 'up') this.jump(1);
      }
    } else if (this.sliding > 0) this.sliding = Math.max(0, this.sliding - dt);
  }
}
