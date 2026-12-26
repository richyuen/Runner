import * as THREE from 'three';
import { clamp, damp, easeInOut, lerp, Spring } from '../core/math';
import type { Juice } from './Juice';

/** A camera set-up relative to the runner: metres right, up and behind, and where it looks. */
export interface Angle {
  x: number;
  y: number;
  z: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
  roll: number;
  /** How closely it tracks her sideways, 0..1 */
  follow: number;
}

export const angle = (o: Partial<Angle> = {}): Angle => ({ x: 0.2, y: 2.0, z: 3.3, lx: 0, ly: 1.2, lz: 7, fov: 74, roll: 0, follow: 0.74, ...o });

export interface ChaseState {
  s: number;
  x: number;
  y: number;
  vx: number;
  slide: number;
  /** 0 at a stroll, 1 flat out. */
  rush: number;
  ground: (s: number) => number;
  limitX: number;
  limitY: number;
  /** Something to keep to one side or the other of, this far from the middle. */
  straps?: number;
  /** Metres above where the angle would have it, unless that is high already. */
  lift: number;
  /** Where the camera may be at `s` metres along and `y` up, given what it is passing. */
  room: (s: number, y: number) => Room;
}

export interface Room {
  /** Clear to here right now. */
  lo: number;
  hi: number;
  /** What it will have to fit through in a moment. */
  soonLo: number;
  soonHi: number;
  floor: number;
  roof: number;
}

const KEYS = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov', 'roll', 'follow'] as const;
const _t = new THREE.Vector3();
const NEAR = 0.08;
/** How far to stay away from a row of straps, in metres. */
const ASIDE = 0.36;
/** Past the feet of the last towers on the title, which are further off than their tops: the camera looks down on them. */
const FAR = 640;

export class Rig {
  readonly cam = new THREE.PerspectiveCamera(74, 1, NEAR, FAR);
  private from = angle();
  private to = angle();
  readonly cur = angle();
  private t = 1;
  private dur = 0.3;
  private x = 0;
  private lookX = 0;
  private y = 0;
  private lookY = 1.2;
  private roll = new Spring(0, 2.6, 0.5);
  private dip = new Spring(0, 5.5, 0.38);
  private fov = new Spring(0, 3.2, 0.7);
  private time = 0;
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

  /** Jump straight to a new set-up. */
  cut(a: Angle) {
    this.from = { ...a };
    this.to = { ...a };
    Object.assign(this.cur, a);
    this.t = 1;
    this.x = NaN;
  }

  /** Swing to a new set-up over `dur` seconds. */
  ease(a: Angle, dur: number) {
    this.from = { ...this.cur };
    this.to = { ...a };
    this.t = 0;
    this.dur = dur;
  }

  bump(v: number) {
    this.dip.kick(v * (this.juice.calm ? 0.3 : 1));
  }
  punch(deg: number) {
    this.fov.kick(deg * 12);
  }

  chase(dt: number, c: ChaseState) {
    this.time += dt;
    this.cam.near = NEAR;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = easeInOut(this.t);
      for (const n of KEYS) this.cur[n] = lerp(this.from[n], this.to[n], k);
    }
    const a = this.cur;
    const tall = this.aspect < 1 ? clamp((1 - this.aspect) / 0.55) : 0;
    const z = a.z + tall * 1.5;
    const h = a.y + tall * 0.35 + c.lift * clamp(3 - a.y);
    const fresh = Number.isNaN(this.x);
    const follow = lerp(a.follow, 0.92, tall);
    const room = c.room(c.s - z, fresh ? c.ground(c.s - z) + h : this.y);
    let wx = c.x * follow + a.x * (1 - tall * 0.7);
    if (c.straps) {
      const off = Math.abs(wx) - c.straps;
      if (Math.abs(off) < ASIDE) wx = Math.sign(wx) * (c.straps + (off < 0 ? -ASIDE : ASIDE));
    }
    wx = clamp(clamp(wx, -c.limitX, c.limitX), room.soonLo, room.soonHi);
    this.x = clamp(fresh ? wx : damp(this.x, wx, 15, dt), room.lo, room.hi);
    const lx = c.x * lerp(follow, 1, 0.35) + a.lx;
    this.lookX = fresh ? lx : damp(this.lookX, lx, 11, dt);
    const g = Math.max(c.ground(c.s - z), c.ground(c.s) - 0.4);
    const wy = clamp(Math.min(g + h + c.y * 0.42 - c.slide * Math.min(0.62, h * 0.3), g + c.limitY), room.floor, Math.max(room.floor, room.roof));
    this.y = fresh ? wy : damp(this.y, wy, 16, dt);
    const ly = c.ground(c.s + a.lz) + a.ly + c.y * 0.5 - c.slide * 0.3;
    this.lookY = fresh ? ly : damp(this.lookY, ly, 14, dt);
    if (fresh) {
      this.roll.set(0);
      this.dip.set(0);
    }

    const calm = this.juice.calm ? 0.25 : 1;
    const j = this.juice.trauma * this.juice.trauma;
    const n = (k: number, f: number) => Math.sin(this.time * f + k * 5.1) * 0.6 + Math.sin(this.time * f * 2.17 + k * 9.7) * 0.4;
    // running is never smooth: a little handheld on top of everything
    const hand = (0.012 + 0.02 * c.rush) * calm;
    const dip = this.dip.update(0, dt);
    this.cam.position.set(this.x + n(1, 41) * j * 0.32 + n(4, 9) * hand, this.y + dip * 0.1 + n(2, 47) * j * 0.26 + n(5, 12) * hand, -c.s + z);
    _t.set(this.lookX + n(6, 7) * hand * 3, this.lookY + dip * 0.22, -c.s - a.lz);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(_t);
    const roll = this.roll.update(-c.vx * 0.0135 * calm, dt) + a.roll * calm + n(3, 37) * j * 0.075;
    this.cam.rotateZ(roll);
    const f = a.fov + c.rush * 15 * lerp(1, 0.5, tall) + this.fov.update(0, dt) + tall * 17;
    this.setFov(clamp(f, 30, 116));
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
    const tall = this.aspect < 1 ? clamp((1 - this.aspect) / 0.55) : 0;
    this.setFov(fov + tall * 22);
  }

  private setFov(f: number) {
    this.cam.fov = f;
    this.cam.updateProjectionMatrix();
  }
}
