import * as THREE from 'three';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';
import { PALETTE_INDEX, type PaletteName } from '../render/uniforms';
import { TAU } from '../core/math';

type Shape = 'puff' | 'shard' | 'sheet' | 'drop';

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  w: THREE.Vector3;
  size: number;
  life: number;
  age: number;
  gravity: number;
  drag: number;
  floor: number;
  grow: number;
}

/** A little cloud, the way a comic draws one: a heap of balls with a scalloped edge. */
function puffGeo() {
  const LOBES = [[0, 0.05, 0, 0.66], [0.56, -0.08, 0.1, 0.46], [-0.52, -0.02, -0.16, 0.5], [0.12, 0.42, 0.14, 0.44], [-0.1, -0.12, 0.54, 0.45], [0.16, 0.02, -0.56, 0.42]] as const;
  const pos: number[] = [];
  const nor: number[] = [];
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (const [x, y, z, r] of LOBES) {
    const p = new THREE.IcosahedronGeometry(1, 1).attributes.position!;
    for (let i = 0; i < p.count; i++) {
      n.fromBufferAttribute(p, i).normalize();
      out.copy(n).multiplyScalar(r).add({ x, y, z });
      pos.push(out.x, out.y * 0.82, out.z);
      // shaded mostly as one ball, so that where two lumps meet hardly draws a line
      n.addScaledVector(out.normalize(), 1.6).normalize();
      nor.push(n.x, n.y, n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

const SHAPES: Record<Shape, () => THREE.BufferGeometry> = {
  puff: puffGeo,
  shard: () => new THREE.TetrahedronGeometry(1, 0).scale(0.35, 1, 0.35) as THREE.BufferGeometry,
  sheet: () => new THREE.PlaneGeometry(0.21, 0.297, 2, 1) as THREE.BufferGeometry,
  drop: () => new THREE.IcosahedronGeometry(1, 1).scale(0.42, 1, 0.42) as THREE.BufferGeometry,
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

class Pool {
  bits: Bit[] = [];
  mesh: THREE.InstancedMesh;
  constructor(shape: Shape, colour: PaletteName, private cap: number, shadow: boolean) {
    let g = SHAPES[shape]();
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position!.count;
    g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(n).fill(PALETTE_INDEX[colour]), 1));
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
    g.deleteAttribute('uv');
    const seeds = g.attributes.aInst!.array as Float32Array;
    for (let i = 0; i < cap; i++) seeds[i * 4] = ((i * 0.618) % 1) * 0.99;
    this.mesh = new THREE.InstancedMesh(g, new InkMaterial({ doubleSide: shape === 'sheet' }), cap);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    if (shadow) this.mesh.layers.enable(CAST_LAYER);
  }
  add(b: Bit) {
    if (this.bits.length >= this.cap) this.bits.shift();
    this.bits.push(b);
  }
  update(dt: number) {
    let k = 0;
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.age += dt;
      if (b.age >= b.life) this.bits.splice(i, 1);
    }
    for (const b of this.bits) {
      const d = Math.exp(-b.drag * dt);
      b.v.multiplyScalar(d);
      b.v.y -= b.gravity * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < b.floor) {
        b.p.y = b.floor;
        b.v.y *= -0.3;
        b.v.x *= 0.6;
        b.v.z *= 0.6;
      }
      b.r.x += b.w.x * dt;
      b.r.y += b.w.y * dt;
      b.r.z += b.w.z * dt;
      const t = b.age / b.life;
      const size = b.size * (1 + b.grow * t) * Math.min(1, (1 - t) * 2.6) * Math.min(1, t * 14 + 0.35);
      _m.compose(b.p, _q.setFromEuler(b.r), _s.setScalar(Math.max(0.001, size)));
      this.mesh.setMatrixAt(k++, _m);
    }
    this.mesh.count = k;
    this.mesh.visible = k > 0;
    if (k) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const rnd = (a: number, b: number) => a + (b - a) * Math.random();

export class Particles {
  readonly root = new THREE.Group();
  private pools: Record<string, Pool>;
  /** In the rain her feet throw up water instead of dust. */
  wet = false;
  constructor() {
    this.pools = {
      dust: new Pool('puff', 'cream', 90, false),
      smoke: new Pool('puff', 'fog', 40, false),
      fumes: new Pool('puff', 'tile', 44, false),
      ink: new Pool('shard', 'ink', 90, false),
      spark: new Pool('shard', 'orange', 90, false),
      sheet: new Pool('sheet', 'paper', 120, true),
      drop: new Pool('drop', 'pale', 70, false),
    };
    for (const p of Object.values(this.pools)) this.root.add(p.mesh);
  }

  private emit(pool: string, p: THREE.Vector3, v: THREE.Vector3, o: Partial<Bit>) {
    this.pools[pool]!.add({ p, v, r: new THREE.Euler(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)), w: new THREE.Vector3(), size: 0.1, life: 0.5, age: 0, gravity: 0, drag: 2, floor: -99, grow: 0, ...o });
  }

  /** Dust kicked up at her feet. `drift` is her speed: the cloud is left behind but not entirely. */
  dust(x: number, y: number, z: number, n: number, power: number, drift = 0, side = 0) {
    if (this.wet) return this.splash(x, y, z, n + 2, drift, 0.45 + power * 0.4);
    for (let i = 0; i < n; i++)
      this.emit('dust', new THREE.Vector3(x + rnd(-0.22, 0.22), y + 0.05, z + rnd(-0.2, 0.3)), new THREE.Vector3(rnd(-1, 1) * power + side, rnd(0.4, 1.5) * power * 0.7, -drift * rnd(0.35, 0.8) + rnd(-1, 1)), {
        size: rnd(0.025, 0.085) * (0.7 + power * 0.25), life: rnd(0.18, 0.42), drag: 3.6, gravity: -0.6, grow: 1.4, w: new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
      });
  }
  smoke(x: number, y: number, z: number, n: number, drift: number) {
    for (let i = 0; i < n; i++) this.emit('smoke', new THREE.Vector3(x + rnd(-0.2, 0.2), y, z), new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.3, 1.2), -drift * rnd(0.2, 0.6)), { size: rnd(0.12, 0.26), life: rnd(0.4, 0.9), drag: 1.8, gravity: -0.8, grow: 1.9 });
  }
  /** What comes out of the back of something that is not going anywhere. */
  fumes(x: number, y: number, z: number, big = 1) {
    this.emit('fumes', new THREE.Vector3(x, y, z), new THREE.Vector3(rnd(-0.35, 0.35), rnd(0.35, 0.8), rnd(0.4, 1)), { size: rnd(0.13, 0.22) * big, life: rnd(1, 2), drag: 0.9, gravity: -0.55, grow: 2.1, w: new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.6, 0.6)) });
  }
  splat(x: number, y: number, z: number, n: number, power: number, drift = 0) {
    for (let i = 0; i < n; i++)
      this.emit('ink', new THREE.Vector3(x, y, z), new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 1.2), rnd(-0.6, 0.6)).normalize().multiplyScalar(power * rnd(0.5, 1.3)).add(new THREE.Vector3(0, 0, -drift * 0.8)), { size: rnd(0.06, 0.2), life: rnd(0.25, 0.55), drag: 2.2, gravity: 9, w: new THREE.Vector3(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)) });
  }
  spark(x: number, y: number, z: number, n: number, drift: number, power = 3.4) {
    for (let i = 0; i < n; i++)
      this.emit('spark', new THREE.Vector3(x, y, z), new THREE.Vector3(rnd(-1, 1), rnd(-0.7, 1), rnd(-0.5, 0.5)).normalize().multiplyScalar(power * rnd(0.6, 1.3)).add(new THREE.Vector3(0, 0, -drift * 0.92)), { size: rnd(0.03, 0.08), life: rnd(0.16, 0.34), drag: 5, w: new THREE.Vector3(rnd(-14, 14), rnd(-14, 14), 0) });
  }
  sheets(x: number, y: number, z: number, n: number, power: number, drift: number, floor = 0) {
    for (let i = 0; i < n; i++)
      this.emit('sheet', new THREE.Vector3(x + rnd(-0.4, 0.4), y + rnd(0, 0.4), z + rnd(-0.4, 0.4)), new THREE.Vector3(rnd(-1, 1) * power, rnd(0.6, 1.5) * power, -drift * rnd(0.4, 1.1) + rnd(-1, 1) * power), { size: rnd(0.8, 1.25), life: rnd(1.1, 2.4), drag: 1.7, gravity: 3.4, floor: floor + 0.01, w: new THREE.Vector3(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)) });
  }
  splash(x: number, y: number, z: number, n: number, drift: number, power = 1) {
    for (let i = 0; i < n; i++)
      this.emit('drop', new THREE.Vector3(x + rnd(-0.2, 0.2), y + 0.05, z), new THREE.Vector3(rnd(-2.2, 2.2) * power, rnd(1.5, 4.2) * power, -drift * rnd(0.6, 1.05)), { size: rnd(0.012, 0.042), life: rnd(0.25, 0.5), drag: 0.8, gravity: 13, r: new THREE.Euler(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5)) });
  }

  clear() {
    for (const p of Object.values(this.pools)) p.bits.length = 0;
  }
  update(dt: number) {
    for (const p of Object.values(this.pools)) p.update(dt);
  }
}
