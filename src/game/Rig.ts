import * as THREE from 'three';
import { clamp, damp, lerp, smooth, Spring } from '../core/math';
import { U } from '../render/uniforms';
import type { Juice } from './Juice';
import { layout } from './side';

/** Where the camera rides behind her: metres up and back, and what it looks at, so high and so far ahead of her. */
export interface View {
  up: number;
  back: number;
  at: number;
  ahead: number;
  fov: number;
  /** How far over to her side of the way it goes with her, 0..1 */
  follow: number;
}

/** Where it starts out from: radians round her from straight behind, by way of her right, metres from her head, and metres up. */
export interface Opening {
  turn: number;
  off: number;
  up: number;
  /** How far over her head it looks, to keep her face clear of the clock. */
  over: number;
  fov: number;
  lean: number;
  /** Seconds it stays there, and how many it then takes to get round. */
  hold: number;
  swing: number;
  /** How far round it starts to go up, 0..1: indoors not until it is past the straps, which it comes in under. */
  rise: number;
}

export interface ChaseState {
  view: View;
  /** How much time has gone by for her, which is less when time is slow. */
  dt: number;
  s: number;
  speed: number;
  x: number;
  vx: number;
  /** 0 at a stroll, 1 flat out. */
  rush: number;
  limitX: number;
  limitY: number;
  /** Something to keep to one side or the other of, this far from the middle. */
  straps?: number;
  /** Where the camera may be at `s` metres along and `y` up, given what it is passing. */
  room: (s: number, y: number) => Room;
}

export interface SideState {
  /** How much time has gone by for her, which is less when time is slow. */
  dt: number;
  s: number;
  /** How far off the ground she is. */
  y: number;
  speed: number;
  rush: number;
  ground: (s: number) => number;
  /** 1 is right up to her, 0 is far enough back to see what is coming. */
  close: number;
  /** Where right up to her is, if not where it is to begin with. */
  near?: Near;
}

/** Metres off and up from the ground, and how far along and up the page she is. */
interface Near {
  off: number;
  eye: number;
  at: number;
  foot: number;
}

export interface Room {
  /** Clear to here right now. */
  lo: number;
  hi: number;
  /** What it will have to fit through in a moment. */
  soonLo: number;
  soonHi: number;
}

const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const NEAR = 0.08;
/** How far off the camera stands when it looks from the side: far enough for things to keep their shape as they go by. */
const BACK = 24;
/** How far to stay away from a row of straps, in metres. */
const ASIDE = 0.36;
/** How fast it can be made to get out of the way of something, in metres a second. */
const PUSH = 6;
/** How soon the camera gives in to being slowed down or hurried along: the more, the sooner. From the side it can take its time. */
const WEIGHT = { behind: 12, side: 5 };
/** How much nearer to her it may get when she is stopped short, as a part of how far behind her it is. */
const NEARER = 0.15;
/** From the side, how far she may drop back on the page then, as a part of how far in from the edge of it she is. */
const DROP = 0.35;
/** Her head, as she runs or rides: metres up, and in front of where she is. It bobs, and the camera does not. */
const HEAD = { up: 1.25, on: 0.22 };
/** Past the feet of the last towers on the title, which are further off than their tops: the camera looks down on them. */
const FAR = 640;

export class Rig {
  readonly cam = new THREE.PerspectiveCamera(74, 1, NEAR, FAR);
  private x = 0;
  private herX = 0;
  private y = 0;
  private across = new Spring(0, 2, 1);
  private look = new Spring(0, 2.6, 1);
  private jolt = 0;
  /** How much further along it is than it should be, and where she was when that was last worked out. */
  private over = 0;
  private was = 0;
  private weight = WEIGHT.behind;
  /** Metres it may run on for when she is stopped short. */
  private spare = 0;
  private roll = new Spring(0, 2.6, 0.5);
  private dip = new Spring(0, 5.5, 0.38);
  private fov = new Spring(0, 3.2, 0.7);
  private time = 0;
  private pace = 0;
  private hurry = 0;
  /** Screen shape: below 1 on phones held upright. */
  aspect = 16 / 9;
  /** Taller than wide, which is also where the overlay changes its layout. */
  get upright() {
    return this.aspect <= 1;
  }

  constructor(private juice: Juice) {}

  resize(aspect: number) {
    this.aspect = aspect;
    this.cam.aspect = aspect;
    this.cam.updateProjectionMatrix();
  }

  /** A new scene: whatever it was doing, it starts afresh. */
  cut() {
    this.x = NaN;
  }

  bump(v: number) {
    this.dip.kick(v * (this.juice.calm ? 0.3 : 1));
  }
  /** A quick one in or out with the lens. Only from the side: behind her it keeps still. */
  punch(deg: number) {
    this.fov.kick(deg * 12);
  }

  /**
   * Square on, from the right: she runs across the page from left to right, and stays where she is on it. The lens is
   * shifted rather than tilted, so upright things stay upright.
   */
  side(dt: number, c: SideState) {
    this.time += dt;
    const { aspect } = this;
    const page = layout(aspect);
    const fresh = Number.isNaN(this.x);
    const near = c.near ?? { off: 6.4, eye: 1, at: aspect > 1 ? 0.4 : 0.5, foot: aspect > 1 ? 0.2 : 0.45 };
    const off = lerp(BACK, near.off, c.close);
    this.hurry = fresh ? c.rush : damp(this.hurry, c.rush, 7, c.dt);
    const wide = page.wide * (1 + 0.1 * this.hurry);
    const across = (wide * off) / BACK;
    const high = across / aspect;
    // over a drop it looks where she is going, and it goes up with her when she is on top of something, though not all the way
    const here = c.ground(c.s);
    const wy = lerp((here + c.ground(c.s + 6)) / 2 + Math.min(c.y, 4) * 0.22, here + c.y, c.close);
    this.y = fresh ? wy : damp(this.y, wy, 5, c.dt);
    this.x = 0;
    if (fresh) {
      this.roll.set(0);
      this.dip.set(0);
      this.fov.set(0);
      this.jolt = 0;
    }
    // stopped short, she drops back a little on the page before it does the same
    this.weight = WEIGHT.side;
    this.spare = DROP * page.at * wide;
    const on = this.glide(dt, c.dt, c.s, c.speed, fresh);
    const calm = this.juice.calm ? 0.25 : 1;
    const j = (this.jolt = damp(this.jolt, this.juice.trauma * this.juice.trauma, 20, dt)) * off * 0.012;
    const n = (k: number, f: number) => Math.sin(this.time * f + k * 5.1) * 0.6 + Math.sin(this.time * f * 2.17 + k * 9.7) * 0.4;
    const dip = this.dip.update(0, c.dt);
    const punch = 1 + this.fov.update(0, c.dt) * 0.006;
    const eye = lerp(2.2, near.eye, c.close);
    const at = lerp(page.at, near.at, c.close);
    const foot = lerp(page.foot, near.foot, c.close);
    this.cam.near = 1;
    this.cam.position.set(off, this.y + eye + dip * 0.05 + n(2, 28) * j + n(5, 1.7) * 0.05 * calm, -(c.s + (0.5 - at) * across + on * (1 - c.close)) + n(1, 25) * j + n(4, 1.3) * 0.08 * calm);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(_t.copy(this.cam.position).setX(-100));
    this.cam.rotateZ(n(3, 22) * j * 0.05);
    this.setFov((Math.atan((high * punch) / 2 / off) * 360) / Math.PI, foot - 0.5 + eye / high);
    U.uBack.value = off;
  }

  /**
   * It has some weight to it: when she is stopped short it glides on a little before it does the same, though it brakes
   * in good time not to run up to her. When time slows down so does the camera: `dt` of it goes by in `real` seconds.
   * Returns how much further along than it should be that brings it.
   */
  glide(real: number, dt: number, s: number, speed: number, fresh = false) {
    if (fresh) {
      this.over = 0;
      this.pace = speed;
      this.was = s;
    }
    const n = Math.max(1, Math.ceil(real / 0.004));
    const h = real / n;
    const gone = (s - this.was) / n;
    const { weight } = this;
    for (let i = 0; i < n; i++) {
      const gain = this.pace - speed;
      let brake = weight * weight * this.over + 2 * weight * gain;
      if (gain > 0) brake = Math.max(brake, Math.min((gain * gain) / (2 * Math.max(this.spare - this.over, 1e-3)), gain / h));
      this.pace -= brake * h;
      this.over += (this.pace * dt) / n - gone;
    }
    this.was = s;
    return this.over;
  }

  /**
   * From behind her, and always from the same height. It looks over the top of everything she jumps, and of everything
   * she ducks under, so it has no need to do either: all it ever does is go along with her to the side.
   */
  chase(dt: number, c: ChaseState) {
    this.time += dt;
    this.cam.near = NEAR;
    const v = c.view;
    const tall = this.aspect < 1 ? clamp((1 - this.aspect) / 0.55) : 0;
    const back = v.back + tall * 1.5;
    this.weight = WEIGHT.behind;
    this.spare = back * NEARER;
    const up = Math.min(v.up + tall * 0.35, c.limitY);
    const fresh = Number.isNaN(this.x);
    const follow = lerp(v.follow, 0.92, tall);
    const at = c.s - back + this.glide(dt, c.dt, c.s, c.speed, fresh);
    const room = c.room(at, up);
    let wx = c.x * follow;
    if (c.straps) {
      const off = Math.abs(wx) - c.straps;
      if (Math.abs(off) < ASIDE) wx = Math.sign(wx) * (c.straps + (off < 0 ? -ASIDE : ASIDE));
    }
    wx = clamp(clamp(wx, -c.limitX, c.limitX), room.soonLo, room.soonHi);
    const lx = c.x * lerp(follow, 1, 0.35);
    if (fresh) {
      this.across.set(wx);
      this.look.set(lx);
      this.roll.set(0);
      this.dip.set(0);
      this.jolt = 0;
    }
    // whatever is in its way pushes it aside, though never all at once
    const { across } = this;
    const to = across.update(wx, dt);
    const push = clamp(clamp(to, room.lo, room.hi) - to, -PUSH * dt, PUSH * dt);
    if (push * across.v < 0) across.v = 0;
    this.x = across.x = to + push;
    this.herX = fresh ? c.x : damp(this.herX, c.x, 14, dt);
    // the faster, the wider it looks; and if she is stopped, she will soon be that fast again
    this.hurry = fresh ? c.rush : damp(this.hurry, c.rush, c.rush > this.hurry ? 4 : 1, c.dt);

    const calm = this.juice.calm ? 0.25 : 1;
    const j = (this.jolt = damp(this.jolt, this.juice.trauma * this.juice.trauma, 20, dt));
    const n = (k: number, f: number) => Math.sin(this.time * f + k * 5.1) * 0.6 + Math.sin(this.time * f * 2.17 + k * 9.7) * 0.4;
    // running is never smooth: a little handheld on top of everything
    const hand = (0.012 + 0.02 * this.hurry) * calm;
    const dip = this.dip.update(0, dt);
    // a bump sways it more than it rattles it: there is something to look out for straight afterwards
    this.cam.position.set(this.x + n(1, 25) * j * 0.16 + n(4, 9) * hand, up + dip * 0.1 + n(2, 28) * j * 0.1 + n(5, 12) * hand, -at);
    _t.set(this.look.update(lx, dt) + n(6, 7) * hand * 3, v.at + dip * 0.22, -at - back - v.ahead);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(_t);
    this.cam.rotateZ(this.roll.update(-c.vx * 0.005 * calm, dt) + n(3, 22) * j * 0.05);
    const f = v.fov + this.hurry * 15 * lerp(1, 0.5, tall) + tall * 17;
    this.setFov(clamp(f, 30, 116));
  }

  /**
   * How a leg begins: in front of her, and then once round to where `chase` has just put it, in one go and with her in
   * the picture all the way. `t` is how long ago that was, and `y` how far off the ground she is. False once it is
   * looking where she is going.
   */
  arrive(t: number, o: Opening, y: number, s: number): boolean {
    const k = (t - o.hold) / o.swing;
    const e = smooth(0, 1, k);
    const rise = smooth(o.rise, o.rise + 0.7, k);
    if (e >= 1 && rise >= 1) return false;
    const { cam, herX: x } = this;
    const z = -s - HEAD.on;
    const [dx, dz] = [cam.position.x - x, cam.position.z - z];
    const turn = lerp(o.turn, Math.atan2(dx, dz), e);
    // upright her face has to fit in between the clock and the name of the place, which is further down the page
    const off = lerp(this.upright ? o.off * 1.25 : o.off, Math.hypot(dx, dz), e * e);
    _q.copy(cam.quaternion);
    cam.position.set(x + Math.sin(turn) * off, lerp(o.up + y * (1 - e), cam.position.y, rise), z + Math.cos(turn) * off);
    cam.near = 0.05;
    cam.lookAt(_t.set(x, HEAD.up + y + (this.upright ? -0.07 : o.over) * (1 - e), z));
    cam.rotateZ(o.lean * (1 - e));
    // the nearer it is to being behind her, the more it looks where she is going rather than at her
    cam.quaternion.slerp(_q, smooth(0.7, 1, e));
    this.setFov(lerp(o.fov, cam.fov, e));
    return Math.abs(turn) > 0.6;
  }

  /** For staged shots: place the camera by hand, with shake still applied. `up` is for looking straight down: which way the head of the page points. */
  shot(dt: number, pos: THREE.Vector3, look: THREE.Vector3, fov: number, roll = 0, near = NEAR, up?: THREE.Vector3) {
    this.time += dt;
    this.cam.near = near;
    this.x = NaN;
    const j = this.juice.trauma * this.juice.trauma;
    const n = (k: number, f: number) => Math.sin(this.time * f + k * 5.1) * 0.6 + Math.sin(this.time * f * 2.17 + k * 9.7) * 0.4;
    const d = pos.distanceTo(look) * 0.055;
    this.cam.position.copy(pos).add(_t.set(n(1, 41) * j * d, n(2, 47) * j * d, 0));
    this.cam.up.set(0, 1, 0);
    if (up) this.cam.up.copy(up);
    else if (Math.abs(pos.x - look.x) + Math.abs(pos.z - look.z) < 0.01) this.cam.up.set(0, 0, -1);
    this.cam.lookAt(look);
    this.cam.rotateZ(roll + n(3, 37) * j * 0.05);
    this.setFov(this.staged(fov));
  }

  /** For going on from how it looked before, rather than cutting away: `k` of the way from that to what has just been set up. */
  ease(k: number, from: THREE.Quaternion, fov: number) {
    this.cam.quaternion.slerp(from, 1 - k);
    this.setFov(lerp(fov, this.cam.fov, k));
  }

  /** Upright there is so little room to either side that a staged shot needs a wider lens. */
  private staged(fov: number) {
    return fov + (this.aspect < 1 ? clamp((1 - this.aspect) / 0.55) : 0) * 22;
  }

  /** How far back a staged shot has to stand to get this much on the page, in metres across and up. */
  back(fov: number, across: number, up = 0) {
    const high = 2 * Math.tan((this.staged(fov) * Math.PI) / 360);
    return Math.max(across / (high * this.aspect), up / high);
  }

  /** `rise`: how far up the page everything is moved, as a part of its height. */
  private setFov(f: number, rise = 0) {
    U.uBack.value = 0;
    this.cam.fov = f;
    if (rise) this.cam.setViewOffset(this.aspect, 1, 0, rise, this.aspect, 1);
    else this.cam.clearViewOffset();
  }
}
