import { clamp, damp, lerp } from '../core/math';

const BUFFER = 0.17;
export const SLIDE_TIME = 0.56;

/** How long a leap lasts at a given cruise speed: quicker feet as the days speed up. */
export const airTimeAt = (cruise: number) => clamp(0.62 - (cruise - 16) * 0.0052, 0.46, 0.62);

/** How high she goes, and for how long, where the only way past anything is over or under it. */
export const LEAP = 1.95;
export const leapTimeAt = (cruise: number) => clamp(0.71 - (cruise - 12) * 0.018, 0.57, 0.72);
/** As far as she can step up or down without breaking her stride. */
const STEP = 0.45;
/** How far short of the top of something her feet may be for her still to get a hand on it and swing herself up. */
export const LEDGE = 0.75;
/** How much of the edge of something she can catch with her heels and still come down on top of it. */
const CATCH = 0.26;
/** She may be this late for a leap from the end of a roof. */
const COYOTE = 0.1;

/** Less than this far short of the other side, and there is no room to come down on anything: she gets hold of the edge instead. */
const ROOM = 3.2;
/** How far above where she fell from she comes up again, off something that gives. */
const SPRING = 0.95;
/** And how far when there is another one to come down on first. */
const HOP = 0.55;
/** Seconds from one of them to the next. */
const BOUND = 0.56;

/** The way down between two roofs and up again on the far side, by how far along it she is. */
interface Plunge {
  from: number;
  /** Where she gets to the bottom of it. */
  low: number;
  to: number;
  /** Where she started from, and how steep that was. */
  y: number;
  steep: number;
  deep: number;
  /** How far up from the bottom she is thrown, or nothing if she has to climb. */
  spring: number;
  /** What there is to come down on, and which of it she is on her way to, if she is not on her way out. */
  on: readonly number[];
  next: number | null;
}

/** What there is to run along the top of, and what hangs over it. Heights are metres above the ground. */
export interface Terrain {
  /** The highest thing she could be standing on at `s` that is no higher than `y`. */
  floor(s: number, y: number): number;
  /** The lowest thing at `s` that hangs over someone whose feet are at `y`. */
  roof(s: number, y: number): number;
}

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
  /** Set where there are no lanes, only forwards. */
  terrain: Terrain | null = null;
  /** The height she is swinging herself up to. */
  private haul = 0;
  private hauled = 0;
  /** Seconds left in which she can still leap from what she has just run off the end of. */
  private edge = 0;
  /** In the air because the ground stopped, not because she jumped. */
  fell = false;
  /** Where there are lanes: whether there is nothing to come down on here. */
  hollow: ((s: number, x: number) => boolean) | null = null;
  private plunge: Plunge | null = null;
  private want: 'up' | 'down' | null = null;
  private wantT = 0;
  /** Which way she means to go as soon as she is high enough. */
  private aside = 0;

  onJump: (big: boolean) => void = () => {};
  onLand: (hard: number) => void = () => {};
  onSlide: () => void = () => {};
  onLane: (dir: number) => void = () => {};
  /** At the bottom of a gap between two roofs: thrown back up, or hanging on to the edge. */
  onDeep: (thrown: boolean) => void = () => {};

  reset(spacing: number, cruise: number, terrain: Terrain | null = null) {
    this.terrain = terrain;
    this.jumpH = terrain ? LEAP : 1.52;
    this.haul = this.edge = 0;
    this.fell = false;
    this.hollow = this.plunge = null;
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

  /** There is something under her feet to jump from, or there was a moment ago. */
  get footed() {
    return this.grounded || this.edge > 0;
  }

  /** On her way up onto something. */
  get hauling() {
    return this.haul > 0;
  }

  /** Between two roofs: on her way down, or back up. */
  get sunk(): 'down' | 'thrown' | 'climbing' | null {
    const q = this.plunge;
    return !q ? null : this.s < q.low ? 'down' : q.spring ? 'thrown' : 'climbing';
  }

  move(dir: number) {
    if (this.terrain) return;
    if (this.plunge && this.y < 0.1) {
      this.aside = dir;
      return;
    }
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
    if (this.footed && !this.under()) this.jump(1);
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

  /** Too low to stand up in here. */
  private under() {
    return this.terrain !== null && this.terrain.roof(this.s, this.y) < this.y + 1.62;
  }

  /** Get a hand on the edge of something, and swing herself up onto it. */
  mount(top: number) {
    if (this.haul) return;
    this.haul = top + 0.06;
    this.hauled = Math.max(5, (this.haul - this.y) / 0.1);
    this.airTime = leapTimeAt(this.cruise);
    this.grounded = this.fell = false;
    this.bounced = true;
    this.sliding = this.airT = this.edge = 0;
  }

  /**
   * Nothing under her feet. Down she goes, and up again on the other side, at `to`: off the top of whatever is standing
   * `deep` metres down, or if there is no room for that, by her hands. It goes by where she is and not by the time, so that
   * however slow she has become, it gets her there. If it is a long way, she goes from one of them to the next, `on` being
   * where they are.
   */
  fall(to: number, deep: number, on: readonly number[] = []) {
    const far = Math.max(0.6, to - this.s);
    const g = (8 * this.jumpH) / (this.airTime * this.airTime);
    const spring = deep < 2 && far > ROOM;
    const down = spring ? deep : Math.min(1.05, 0.2 + far * 0.24);
    const time = (Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * (down + this.y))) + this.vy) / g;
    const low = spring ? clamp(this.speed * time, 0.9, far * 0.45) : far * 0.62;
    this.plunge = { from: this.s, low: this.s + low, to: this.s + far, y: this.y, steep: clamp(-this.vy / 12) * 0.7, deep: down, spring: spring ? down + SPRING : 0, on, next: null };
    this.aside = 0;
    this.grounded = this.bounced = false;
    this.fell = true;
    this.sliding = this.airT = this.edge = 0;
    this.airTime = clamp(time, 0.16, 0.5);
  }

  jump(k: number, bounce = false) {
    this.airTime = this.terrain ? leapTimeAt(this.cruise) : airTimeAt(this.cruise) * (bounce ? 1.12 : 1);
    this.haul = this.edge = 0;
    this.fell = false;
    this.plunge = null;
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

    const was = this.y;
    if (this.plunge) return this.sink(this.plunge, dt);
    if (this.grounded && this.terrain) {
      const f = this.terrain.floor(this.s, was + STEP);
      if (f > was - STEP) this.y = clamp(f, was - 10 * dt, was + 18 * dt);
      else {
        // nothing more to run on
        this.grounded = false;
        this.fell = true;
        this.bounced = false;
        this.vy = this.airT = 0;
        this.airTime = leapTimeAt(this.cruise);
        this.edge = COYOTE;
      }
    }
    if (this.haul) {
      this.y += this.hauled * dt;
      this.airT = clamp(this.airT + dt / this.airTime);
      if (this.y < this.haul) return;
      this.y = this.haul;
      this.haul = this.vy = 0;
    } else if (!this.grounded) {
      const g = (8 * this.jumpH) / (this.airTime * this.airTime);
      this.y += this.vy * dt - 0.5 * g * dt * dt;
      this.vy -= g * dt;
      this.edge -= dt;
      this.airT = clamp(this.airT + dt / this.airTime);
      const f = this.terrain ? this.terrain.floor(this.s, was + CATCH) : this.hollow?.(this.s, this.x) ? -99 : 0;
      if (this.y <= f && this.vy <= 0) {
        this.y = f;
        const hard = -this.vy;
        this.vy = 0;
        this.grounded = true;
        this.fell = false;
        this.onLand(hard);
        if (this.want === 'down') this.slide();
        else if (this.want === 'up' && !this.under()) this.jump(1);
      }
    } else if (this.sliding > 0) {
      this.sliding = Math.max(0, this.sliding - dt);
      if (!this.sliding && this.under()) this.sliding = 0.03;
      if (this.terrain && this.want === 'up' && !this.under()) this.jump(1);
    }
  }

  /** The one that she gets to from here in a single bound, unless that gets her all the way across. */
  private onto(q: Plunge) {
    const bound = Math.max(4.4, this.speed * BOUND);
    if (q.to - this.s < bound * 1.45) return null;
    const near = q.on.filter((s) => s > this.s + bound * 0.6 && s < q.to - bound * 0.5);
    return near.length ? near.reduce((a, b) => (Math.abs(b - this.s - bound) < Math.abs(a - this.s - bound) ? b : a)) : null;
  }

  private sink(q: Plunge, dt: number) {
    const was = this.y;
    const { s } = this;
    if (q.next !== null && s >= q.next) q.low = q.next;
    if (s < q.low) {
      const k = (s - q.from) / (q.low - q.from);
      this.y = lerp(q.y, -q.deep, k * q.steep + k * k * (1 - q.steep));
    } else {
      if (this.prevS < q.low) {
        q.next = q.spring ? this.onto(q) : null;
        this.airT = 0;
        this.airTime = clamp(((q.next ?? q.to) - q.low) / Math.max(4, this.speed), 0.14, 0.9);
        this.fell = false;
        this.bounced = true;
        this.onDeep(q.spring > 0);
      }
      const k = clamp((s - q.low) / ((q.next ?? q.to) - q.low));
      // thrown, it is as if she had jumped; otherwise it is a matter of getting an elbow over the edge
      const a = 2 * (q.spring + Math.sqrt(q.spring * (q.spring - q.deep)));
      this.y = q.next !== null ? -q.deep + 4 * (q.deep + HOP) * k * (1 - k) : q.spring ? -q.deep + a * k - (a - q.deep) * k * k : -q.deep * (1 - k) ** 2;
      if (this.aside && this.y >= 0.1) {
        this.move(this.aside);
        this.aside = 0;
      }
    }
    if (dt > 0) this.vy = clamp((this.y - was) / dt, -24, 24);
    this.airT = clamp(this.airT + dt / this.airTime);
    // over the edge of one of the roofs beside her by then, she can come down on that
    const roof = s < q.to && s > q.low && was > this.y && this.y <= 0 && this.hollow && !this.hollow(s, this.x);
    if (s < q.to && !roof) return;
    this.plunge = null;
    this.y = this.vy = 0;
    this.grounded = true;
    this.fell = this.bounced = false;
    this.onLand(q.spring ? 9 : 4);
    if (this.want === 'down') this.slide();
    else if (this.want === 'up') this.jump(1);
  }
}
