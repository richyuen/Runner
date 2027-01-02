import * as THREE from 'three';
import type { Assets } from '../render/Assets';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';
import { OUTSIDE } from '../render/uniforms';

/** `unseen` things only stand in the sun's way: they shape the light indoors and are never drawn. */
export type MatKind = 'solid' | 'crowd' | 'wind' | 'wire' | 'ground' | 'sheer' | 'unseen';

/** Whether it moves, and so has to be written afresh in every frame. Of some things that do there are a great many, all the way down the street. */
export type Moves = boolean | 'many';

/** One placed prop. World z is -s, where s is distance travelled. */
export interface Placed {
  s: number;
  x: number;
  y: number;
  ry: number;
  rx: number;
  rz: number;
  scale: number;
  /** Taller than it is wide, and longer. */
  sy: number;
  sz: number;
  /** x: seed 0..1, y: crowd lean / wind hinge, z: darken, w: free */
  inst: [number, number, number, number];
  hidden: boolean;
  track: Track;
  /** Slot in the sorted buffers. */
  i: number;
}

/** Metres ahead that still cast shadows, unless a scene asks for more. */
const SHADOW_REACH = 72;

/** Where each family of props drops to its decimated version, in metres ahead. */
const split = (prop: string) => (/^(p\d|sit|walk)/.test(prop) ? 15 : /^(bike_row|pod)/.test(prop) ? 20 : /^tree/.test(prop) ? 40 : 62);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/**
 * All copies of one prop. Instances are sorted by distance and only the stretch around the camera
 * is uploaded, so a whole zone can be laid out up front at the cost of one draw call per prop.
 */
export class Track {
  items: Placed[] = [];
  mesh: THREE.InstancedMesh;
  private mats = new Float32Array(0);
  private insts = new Float32Array(0);
  private lo = -1;
  private hi = -1;
  private dirty = true;
  private cap = 0;
  /** Decimated copy for everything past `split` metres, and for all shadows. */
  private far: THREE.InstancedMesh | null = null;
  private caster: THREE.InstancedMesh | null = null;
  private mid = -1;

  constructor(readonly name: string, private geo: THREE.BufferGeometry, private mat: InkMaterial, private cast: boolean, readonly dynamic: Moves, private lo_: THREE.BufferGeometry | null, private split: number, private seen = true) {
    this.mesh = this.alloc(16);
  }

  private alloc(n: number) {
    this.cap = n;
    const make = (src: THREE.BufferGeometry) => {
      const geo = src.clone();
      geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      const m = new THREE.InstancedMesh(geo, this.mat, n);
      m.frustumCulled = false;
      m.count = 0;
      m.matrixAutoUpdate = false;
      return m;
    };
    const m = make(this.geo);
    if (this.lo_ && this.dynamic !== true) {
      this.far = make(this.lo_);
      if (this.cast) {
        // shares the near mesh's instances, but is only ever seen by the sun
        const c = (this.caster = make(this.lo_));
        c.instanceMatrix = m.instanceMatrix;
        c.geometry.setAttribute('aInst', m.geometry.attributes.aInst!);
        c.layers.set(CAST_LAYER);
      }
    } else if (!this.seen) m.layers.set(CAST_LAYER);
    else if (this.cast) m.layers.enable(CAST_LAYER);
    return m;
  }

  clear() {
    this.items.length = 0;
    for (const m of this.meshes) {
      m.count = 0;
      m.visible = false;
    }
    this.lo = this.hi = -1;
    this.dirty = true;
  }

  private get meshes() {
    return [this.mesh, this.far, this.caster].filter((m) => m !== null);
  }

  write(p: Placed) {
    _e.set(p.rx, p.ry, p.rz, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(p.x, p.y, -p.s);
    const k = p.hidden ? 0 : p.scale;
    _s.set(k, k * p.sy, k * p.sz);
    _m.compose(_p, _q, _s).toArray(this.mats, p.i * 16);
    this.insts.set(p.inst, p.i * 4);
    this.dirty = true;
  }

  build(parent: THREE.Object3D) {
    const n = this.items.length;
    this.items.sort((a, b) => a.s - b.s);
    if (n > this.cap) {
      for (const m of this.meshes) {
        m.removeFromParent();
        m.geometry.dispose();
        m.dispose();
      }
      this.mesh = this.alloc(Math.ceil(n * 1.4));
    }
    if (this.mats.length < n * 16) {
      this.mats = new Float32Array(Math.ceil(n * 1.4) * 16);
      this.insts = new Float32Array(Math.ceil(n * 1.4) * 4);
    }
    this.items.forEach((p, i) => {
      p.i = i;
      this.write(p);
    });
    if (n && !this.mesh.parent) parent.add(...this.meshes);
    this.lo = this.hi = this.mid = -1;
  }

  /** Puts one of them in place `k` of what is drawn. */
  private put(p: Placed, m: THREE.InstancedMesh, k: number) {
    (m.instanceMatrix.array as Float32Array).set(this.mats.subarray(p.i * 16, p.i * 16 + 16), k * 16);
    (m.geometry.attributes.aInst!.array as Float32Array).set(this.insts.subarray(p.i * 4, p.i * 4 + 4), k * 4);
  }

  update(from: number, to: number, eye: number, reach: number) {
    const it = this.items;
    if (!it.length) return;
    const M = this.mesh.instanceMatrix.array as Float32Array;
    const A = this.mesh.geometry.attributes.aInst!.array as Float32Array;
    // how many of these are close enough to matter to the sun's depth pass
    let near = 0;
    if (this.dynamic) {
      const { far } = this;
      const mid = far ? eye + this.split : Infinity;
      let k = 0;
      for (const p of it) {
        if (p.hidden || p.s < from || p.s > Math.min(to, mid)) continue;
        this.write(p);
        this.put(p, this.mesh, k++);
        if (p.s < eye + reach) near = k;
      }
      this.mesh.count = k;
      this.mesh.visible = k > 0;
      if (far) {
        let n = 0;
        for (const p of it) {
          if (p.hidden || p.s <= mid || p.s > to) continue;
          this.write(p);
          this.put(p, far, n++);
          // the sun gets all of them out of the same buffer, one after another
          if (p.s < eye + reach) this.put(p, this.mesh, near++);
        }
        far.count = n;
        far.visible = n > 0;
        far.instanceMatrix.needsUpdate = true;
        far.geometry.attributes.aInst!.needsUpdate = true;
      }
    } else {
      let lo = 0;
      let hi = it.length;
      while (lo < hi && it[lo]!.s < from) lo++;
      while (hi > lo && it[hi - 1]!.s > to) hi--;
      let mid = hi;
      if (this.far) while (mid > lo && it[mid - 1]!.s > eye + this.split) mid--;
      if (lo === this.lo && hi === this.hi && mid === this.mid && !this.dirty) return;
      this.lo = lo;
      this.hi = hi;
      this.mid = mid;
      M.set(this.mats.subarray(lo * 16, hi * 16));
      A.set(this.insts.subarray(lo * 4, hi * 4));
      this.mesh.count = mid - lo;
      this.mesh.visible = mid > lo;
      if (this.far) {
        (this.far.instanceMatrix.array as Float32Array).set(this.mats.subarray(mid * 16, hi * 16));
        (this.far.geometry.attributes.aInst!.array as Float32Array).set(this.insts.subarray(mid * 4, hi * 4));
        this.far.count = hi - mid;
        this.far.visible = hi > mid;
        this.far.instanceMatrix.needsUpdate = true;
        this.far.geometry.attributes.aInst!.needsUpdate = true;
      }
    }
    this.dirty = false;
    if (!this.dynamic) while (this.lo + near < this.hi && it[this.lo + near]!.s < eye + reach) near++;
    if (this.caster) {
      this.caster.count = near;
      this.caster.visible = near > 0;
    } else this.mesh.userData.near = Math.min(near, this.mesh.count);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.attributes.aInst!.needsUpdate = true;
  }
}

export interface PlaceOpts {
  y?: number;
  ry?: number;
  rx?: number;
  rz?: number;
  scale?: number;
  sy?: number;
  sz?: number;
  inst?: [number, number, number, number];
}

/** Holds every prop in the current zone. */
export class Stage {
  readonly root = new THREE.Group();
  private tracks = new Map<string, Track>();
  private mats: Record<MatKind, InkMaterial>;
  private seed = 1;

  /** `casts` picks which props throw shadows. `outside` is for scenery seen through a window. */
  constructor(private assets: Assets, private casts: (prop: string) => boolean = () => true, outside = false) {
    const uniforms = outside ? OUTSIDE : undefined;
    this.mats = {
      solid: new InkMaterial({ uniforms }),
      crowd: new InkMaterial({ crowd: true, uniforms }),
      wind: new InkMaterial({ wind: true, thin: true, doubleSide: true, uniforms }),
      wire: new InkMaterial({ thin: true, uniforms }),
      ground: new InkMaterial({ uniforms }),
      sheer: new InkMaterial({ doubleSide: true, uniforms }),
      unseen: new InkMaterial({ uniforms }),
    };
  }

  private rand() {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  clear() {
    for (const t of this.tracks.values()) t.clear();
  }

  place(prop: string, s: number, x: number, o: PlaceOpts = {}, kind: MatKind = 'solid', dynamic: Moves = false): Placed {
    const key = `${prop}|${kind}|${dynamic ? (dynamic === true ? 'd' : 'm') : 's'}`;
    let t = this.tracks.get(key);
    if (!t) {
      const lo = `${prop}_lo`;
      t = new Track(prop, this.assets.get(prop), this.mats[kind], kind !== 'ground' && this.casts(prop), dynamic, this.assets.has(lo) ? this.assets.get(lo) : null, split(prop), kind !== 'unseen');
      this.tracks.set(key, t);
    }
    const p: Placed = {
      s, x, y: o.y ?? 0, ry: o.ry ?? 0, rx: o.rx ?? 0, rz: o.rz ?? 0, scale: o.scale ?? 1, sy: o.sy ?? 1, sz: o.sz ?? 1,
      inst: o.inst ?? [this.rand() * 0.99, 1, 0, 0], hidden: false, track: t, i: 0,
    };
    t.items.push(p);
    return p;
  }

  build() {
    for (const t of this.tracks.values()) t.build(this.root);
  }

  /**
   * `reach` is how many metres ahead still cast shadows. Looked at from the side, everything is about as far away as
   * everything else, so all of it is drawn in full.
   */
  update(s: number, behind = 14, ahead = 190, reach = SHADOW_REACH, side = false) {
    for (const t of this.tracks.values()) t.update(s - behind, s + ahead, side ? s + 500 : s, side ? reach - 500 : reach);
  }
}
