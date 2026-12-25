import * as THREE from 'three';
import type { Assets } from '../render/Assets';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';

export type MatKind = 'solid' | 'crowd' | 'wind' | 'wire' | 'ground' | 'sheer';

/** One placed prop. World z is -s, where s is distance travelled. */
export interface Placed {
  s: number;
  x: number;
  y: number;
  ry: number;
  rx: number;
  rz: number;
  scale: number;
  sy: number;
  /** x: seed 0..1, y: crowd lean / wind hinge, z: darken, w: free */
  inst: [number, number, number, number];
  hidden: boolean;
  track: Track;
  /** Slot in the sorted buffers. */
  i: number;
}

/** Metres from the back of the window that still cast shadows. */
const SHADOW_REACH = 92;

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

  constructor(readonly name: string, private geo: THREE.BufferGeometry, private mat: InkMaterial, private cast: boolean, readonly dynamic: boolean) {
    this.mesh = this.alloc(16);
  }

  private alloc(n: number) {
    this.cap = n;
    const geo = this.geo.clone();
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    const m = new THREE.InstancedMesh(geo, this.mat, n);
    m.frustumCulled = false;
    m.count = 0;
    m.matrixAutoUpdate = false;
    if (this.cast) m.layers.enable(CAST_LAYER);
    return m;
  }

  clear() {
    this.items.length = 0;
    this.mesh.count = 0;
    this.lo = this.hi = -1;
    this.dirty = true;
  }

  write(p: Placed) {
    _e.set(p.rx, p.ry, p.rz, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(p.x, p.y, -p.s);
    const k = p.hidden ? 0 : p.scale;
    _s.set(k, k * p.sy, k);
    _m.compose(_p, _q, _s).toArray(this.mats, p.i * 16);
    this.insts.set(p.inst, p.i * 4);
    this.dirty = true;
  }

  build(parent: THREE.Object3D) {
    const n = this.items.length;
    this.items.sort((a, b) => a.s - b.s);
    if (n > this.cap) {
      this.mesh.removeFromParent();
      this.mesh.geometry.dispose();
      this.mesh.dispose();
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
    if (n && !this.mesh.parent) parent.add(this.mesh);
    this.lo = this.hi = -1;
  }

  update(from: number, to: number) {
    const it = this.items;
    if (!it.length) return;
    const M = this.mesh.instanceMatrix.array as Float32Array;
    const A = this.mesh.geometry.attributes.aInst!.array as Float32Array;
    if (this.dynamic) {
      let k = 0;
      for (const p of it) {
        if (p.hidden || p.s < from || p.s > to) continue;
        this.write(p);
        M.set(this.mats.subarray(p.i * 16, p.i * 16 + 16), k * 16);
        A.set(this.insts.subarray(p.i * 4, p.i * 4 + 4), k * 4);
        k++;
      }
      this.mesh.count = k;
      this.mesh.visible = k > 0;
    } else {
      let lo = 0;
      let hi = it.length;
      while (lo < hi && it[lo]!.s < from) lo++;
      while (hi > lo && it[hi - 1]!.s > to) hi--;
      if (lo === this.lo && hi === this.hi && !this.dirty) return;
      this.lo = lo;
      this.hi = hi;
      M.set(this.mats.subarray(lo * 16, hi * 16));
      A.set(this.insts.subarray(lo * 4, hi * 4));
      this.mesh.count = hi - lo;
      this.mesh.visible = hi > lo;
    }
    this.dirty = false;
    // how many of these are close enough to matter to the sun's depth pass
    let near = this.mesh.count;
    if (!this.dynamic) {
      near = 0;
      while (near < this.mesh.count && it[this.lo + near]!.s < from + SHADOW_REACH) near++;
    }
    this.mesh.userData.near = near;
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
  inst?: [number, number, number, number];
}

/** Holds every prop in the current zone. */
export class Stage {
  readonly root = new THREE.Group();
  private tracks = new Map<string, Track>();
  private mats: Record<MatKind, InkMaterial>;
  private seed = 1;

  constructor(private assets: Assets) {
    this.mats = {
      solid: new InkMaterial(),
      crowd: new InkMaterial({ crowd: true }),
      wind: new InkMaterial({ wind: true, thin: true, doubleSide: true }),
      wire: new InkMaterial({ thin: true }),
      ground: new InkMaterial(),
      sheer: new InkMaterial({ doubleSide: true }),
    };
  }

  private rand() {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  clear() {
    for (const t of this.tracks.values()) t.clear();
  }

  place(prop: string, s: number, x: number, o: PlaceOpts = {}, kind: MatKind = 'solid', dynamic = false): Placed {
    const key = `${prop}|${kind}|${dynamic ? 'd' : 's'}`;
    let t = this.tracks.get(key);
    if (!t) {
      t = new Track(prop, this.assets.get(prop), this.mats[kind], kind !== 'ground', dynamic);
      this.tracks.set(key, t);
    }
    const p: Placed = {
      s, x, y: o.y ?? 0, ry: o.ry ?? 0, rx: o.rx ?? 0, rz: o.rz ?? 0, scale: o.scale ?? 1, sy: o.sy ?? 1,
      inst: o.inst ?? [this.rand() * 0.99, 1, 0, 0], hidden: false, track: t, i: 0,
    };
    t.items.push(p);
    return p;
  }

  build() {
    for (const t of this.tracks.values()) t.build(this.root);
  }

  update(s: number, behind = 14, ahead = 190) {
    for (const t of this.tracks.values()) t.update(s - behind, s + ahead);
  }
}
