import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, lerp, smooth } from '../core/math';
import { mergeByPalette } from '../render/Assets';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/** Every part of an attitude, and how many numbers it takes. */
const PARTS = { hips: 3, chest: 3, slope: 2, turn: 2, roll: 2, head: 3, look: 3, foreL: 5, foreR: 5, hindL: 5, hindR: 5, tail: 5, hump: 1, flat: 1, ears: 2, lids: 1 } as const;
type Part = keyof typeof PARTS;
const NAMES = Object.keys(PARTS) as Part[];
export const PAWS = ['foreL', 'foreR', 'hindL', 'hindR'] as const;

/**
 * An attitude. Places are in metres ahead, up and to its right, from the spot on the ground that it is over, and angles are in radians.
 * slope: how far its back points up, over the hips and over the shoulders; turn: how far each of them is turned to the right, and roll: leaning that way.
 * look: to the right, down, and with its head on one side. A paw: where its sole is, how far the toes droop, and how much of the leg lies on the ground behind it (0 is on tiptoe, as cats are).
 * tail: how far up it points at the root, half way and at the tip, and to the right half way and at the tip. flat: how much of itself it lets go when it lies on something.
 * ears: folded back. lids: 1 is shut.
 */
export type Pose = Record<Part, readonly number[]>;

const paw = (ahead: number, up: number, right: number, droop = 0, heel = 0) => [ahead, up, right, droop, heel];

/** On all fours. The same as in tools/blender/cat.py. */
export const STAND: Pose = {
  hips: [-0.106, 0.2, 0], chest: [0.084, 0.2, 0], slope: [0.05, 0.1], turn: [0, 0], roll: [0, 0],
  head: [0.186, 0.262, 0], look: [0, 0, 0],
  foreL: paw(0.11, 0, -0.03), foreR: paw(0.11, 0, 0.03), hindL: paw(-0.114, 0, -0.037), hindR: paw(-0.114, 0, 0.037),
  tail: [1.1, 1.3, 0.9, 0, 0], hump: [0], flat: [0], ears: [0, 0], lids: [0],
};
/** On its behind, as straight as it gets, with its tail round its feet. */
export const SIT: Pose = {
  hips: [-0.045, 0.064, 0], chest: [0.042, 0.178, 0], slope: [0.9, 0.95], turn: [0, 0], roll: [0, 0],
  head: [0.092, 0.276, 0], look: [0, 0, 0],
  foreL: paw(0.082, 0, -0.022), foreR: paw(0.082, 0, 0.022), hindL: paw(0.03, 0, -0.056, 0, 1), hindR: paw(0.03, 0, 0.056, 0, 1),
  tail: [-0.3, 0, 0, 1.5, 2.9], hump: [0], flat: [0], ears: [0, 0], lids: [0],
};
/** All of it on the ground, its paws out in front. */
export const LIE: Pose = {
  hips: [-0.092, 0.053, 0], chest: [0.076, 0.061, 0], slope: [0.05, 0.3], turn: [0, 0], roll: [0, 0],
  head: [0.158, 0.142, 0], look: [0, 0, 0],
  foreL: paw(0.186, 0, -0.03, 0, 1), foreR: paw(0.172, 0, 0.033, 0, 1), hindL: paw(-0.045, 0, -0.058, 0, 1), hindR: paw(-0.045, 0, 0.058, 0, 1),
  tail: [-0.3, 0, 0, 0.6, 1.4], hump: [0], flat: [1], ears: [0, 0], lids: [0],
};

/** A bit of both. */
export function mix(a: Pose, b: Pose, k: number): Pose {
  const out = {} as Pose;
  for (const n of NAMES) out[n] = a[n].map((v, i) => lerp(v, b[n][i]!, k));
  return out;
}

/** The same, so many metres further on. */
export const ahead = (p: Pose, by: number): Pose =>
  Object.fromEntries(NAMES.map((n) => [n, ['hips', 'chest', 'head', ...PAWS].includes(n) ? [p[n][0]! + by, ...p[n].slice(1)] : p[n]])) as unknown as Pose;

/** Runs through [when, what] without a jolt: it never goes too far and has to come back, and between two that are the same it stands still. */
export function track(keys: readonly (readonly [number, number])[]): (t: number) => number {
  const n = keys.length;
  const step = (k: number) => keys[k + 1]![0] - keys[k]![0];
  const rise = (k: number) => (keys[k + 1]![1] - keys[k]![1]) / step(k);
  const lean = keys.map((_, k) => {
    if (k === 0 || k === n - 1) return 0;
    const [a, b, h, j] = [rise(k - 1), rise(k), step(k - 1), step(k)];
    return a * b <= 0 ? 0 : (3 * (h + j)) / ((2 * j + h) / a + (j + 2 * h) / b);
  });
  return (t) => {
    if (t <= keys[0]![0]) return keys[0]![1];
    if (t >= keys[n - 1]![0]) return keys[n - 1]![1];
    let k = 0;
    while (t > keys[k + 1]![0]) k++;
    const h = step(k);
    const u = (t - keys[k]![0]) / h;
    const w = 1 - u;
    return keys[k]![1] * w * w * (1 + 2 * u) + lean[k]! * h * u * w * w + keys[k + 1]![1] * u * u * (3 - 2 * u) - lean[k + 1]! * h * u * u * w;
  };
}

/** The same for a whole cat. */
export function moves(keys: readonly (readonly [number, Pose])[]): (t: number) => Pose {
  const all = NAMES.map((n) => [n, Array.from({ length: PARTS[n] }, (_, i) => track(keys.map(([t, p]) => [t, p[n][i]!] as const)))] as const);
  return (t) => {
    const out = {} as Pose;
    for (const [n, f] of all) out[n] = f.map((g) => g(t));
    return out;
  };
}

/** A line with a bone every so often. `ts`: how far along it each of them sits, in joints. */
interface Thread {
  bones: THREE.Bone[];
  ts: number[];
  /** The joints, and which way is right at each of them. */
  at: THREE.Vector3[];
  right: THREE.Vector3[];
}

/** From the middle of a paw to the ground. */
const SOLE = 0.0145;
/** And from the middle of it to the bed, when it is asleep. */
export const BASE = -0.06;

const _a = V();
const _b = V();
const _c = V();
const _d = V();
const _p = V();
const _x = V();
const _y = V();
const _z = V();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();

/** A cat, ginger and white. There is not a straight line in it: where every ring of it goes is worked out again for every picture, from where it has put its paws and what it is looking at. */
export class Cat {
  readonly root = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  /** The same one, curled up and asleep. */
  readonly nap: THREE.SkinnedMesh;
  /** Where each paw is, in the order of PAWS: written by `take`, and there to be changed before `settle`. */
  readonly paws = PAWS.map(() => ({ at: V(), way: 0, droop: 0, heel: 0 }));
  /** The middle of its head, and which way that faces. */
  readonly head = V();
  readonly gaze = new THREE.Matrix4();
  /** How high the ground is, if that matters to its tail. */
  floor: ((x: number, z: number) => number) | null = null;
  /** How full its lungs are, -1..1. */
  breath = 0;
  private readonly inst = new THREE.Vector4(0.5, 0, 0, 0);
  private readonly smear = { value: V() };
  private readonly smearC = { value: V() };
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly rest = new Map<string, THREE.Matrix4>();
  private readonly threads: Record<string, Thread> = {};
  private pose: Pose = STAND;
  private readonly hips = { at: V(), x: V(), y: V(), z: V() };
  private readonly chest = { at: V(), x: V(), y: V(), z: V() };
  private way = 0;
  /** What it looks like asleep on something flat. */
  private readonly flat: { at: THREE.BufferAttribute; up: THREE.BufferAttribute };

  constructor(gltf: GLTF) {
    const rig = gltf.scene.getObjectByName('Cat')!;
    // hers will do: it is made for cloth and skin, and it has been used before anybody comes home
    const mat = new InkMaterial({ smear: true, uniforms: { uSmear: this.smear, uSmearC: this.smearC } });
    mat.uniforms.uInst!.value = this.inst;
    let skeleton!: THREE.Skeleton;
    const sew = (name: string) => {
      const part = rig.getObjectByName(name)!;
      part.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (skeleton = (o as THREE.SkinnedMesh).skeleton));
      const m = new THREE.SkinnedMesh(mergeByPalette(part, true), mat);
      m.bind(skeleton, new THREE.Matrix4());
      m.frustumCulled = false;
      m.layers.enable(CAST_LAYER);
      return m;
    };
    this.mesh = sew('CatMesh');
    this.nap = sew('CatNap');
    skeleton.bones.forEach((b, i) => {
      b.matrixAutoUpdate = false;
      const rest = skeleton.boneInverses[i]!.clone().invert();
      b.matrix.copy(rest);
      this.bones.set(b.name, b);
      this.rest.set(b.name, rest);
      this.root.add(b);
      const [, line, far] = /^([a-zA-Z]+)_(\d{3})$/.exec(b.name) ?? [];
      if (!line) return;
      const th = (this.threads[line] ??= { bones: [], ts: [], at: [], right: [] });
      th.bones.push(b);
      th.ts.push(+far! / 100);
    });
    for (const [name, n] of [['back', 7], ['tail', 10], ['foreL', 4], ['foreR', 4], ['hindL', 4], ['hindR', 4]] as const) {
      const th = this.threads[name]!;
      for (let i = 0; i < n; i++) {
        th.at.push(V());
        th.right.push(V());
      }
    }
    this.root.add(this.mesh, this.nap);
    const { position, normal } = this.nap.geometry.attributes;
    this.flat = { at: position!.clone() as THREE.BufferAttribute, up: normal!.clone() as THREE.BufferAttribute };
    this.asleep(false);
  }

  /** As good as new, wherever it has been. */
  fresh() {
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.floor = null;
    this.breath = 0;
    this.dim(0);
    this.shade(true);
    this.asleep(false);
  }

  asleep(on: boolean) {
    this.mesh.visible = !on;
    this.nap.visible = on;
  }

  /** How much of it is lost in the dark, 0..1. */
  dim(v: number) {
    this.inst.z = v;
  }

  /** Whether the light has to go round it. */
  shade(on: boolean) {
    for (const m of [this.mesh, this.nap]) on ? m.layers.enable(CAST_LAYER) : m.layers.disable(CAST_LAYER);
  }

  /** Metres ahead, up and to its right of the spot it is over. */
  private spot(p: readonly number[], at: THREE.Vector3, out: THREE.Vector3) {
    const [s, c] = [Math.sin(this.way), Math.cos(this.way)];
    return out.set(at.x + s * p[0]! - c * p[2]!, at.y + p[1]!, at.z + c * p[0]! + s * p[2]!);
  }

  /**
   * Strike an attitude over the spot `at`, pointing `way`: 0 is at us, and more of it is to our right. Nothing is final until `settle`,
   * so that whoever knows better can still put a paw somewhere else.
   */
  take(p: Pose, at: THREE.Vector3, way: number) {
    this.pose = p;
    this.way = way;
    for (const [b, part, i] of [[this.hips, 'hips', 0], [this.chest, 'chest', 1]] as const) {
      this.spot(p[part], at, b.at);
      const w = way - p.turn[i]!;
      const [s, c] = [Math.sin(w), Math.cos(w)];
      const [u, v] = [Math.sin(p.slope[i]!), Math.cos(p.slope[i]!)];
      const [q, r] = [Math.sin(p.roll[i]!), Math.cos(p.roll[i]!)];
      b.y.set(s * v, u, c * v);
      _z.set(-s * u, v, -c * u);
      _x.set(-c, 0, s);
      b.x.copy(_x).multiplyScalar(r).addScaledVector(_z, -q);
      b.z.copy(_z).multiplyScalar(r).addScaledVector(_x, q);
    }
    this.spot(p.head, at, this.head);
    this.gaze.makeRotationFromEuler(_e.set(p.look[1]!, way - p.look[0]!, p.look[2]!, 'YXZ'));
    PAWS.forEach((n, i) => {
      const f = this.paws[i]!;
      this.spot(p[n], at, f.at);
      f.way = way;
      f.droop = p[n][3]!;
      f.heel = p[n][4]!;
    });
    return this;
  }

  /** Look at something, as far as `k` goes, wherever its body is pointing. `tilt`: with its head on one side. */
  watch(what: THREE.Vector3, k = 1, tilt = 0) {
    _a.copy(what).sub(this.head);
    const [x, y, z] = [this.pose.look[1]!, this.way - this.pose.look[0]!, this.pose.look[2]!];
    const yaw = Math.atan2(_a.x, _a.z);
    const near = y + Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y)) * k;
    this.gaze.makeRotationFromEuler(_e.set(lerp(x, -Math.atan2(_a.y, Math.hypot(_a.x, _a.z)), k), near, lerp(z, tilt, k), 'YXZ'));
  }

  /** Now it has made up its mind: everything else follows from that. */
  settle() {
    const p = this.pose;
    const { hips, chest } = this;
    const face = _c.setFromMatrixColumn(this.gaze, 2);
    const crown = _d.setFromMatrixColumn(this.gaze, 1);

    // its back: from the end of it over hips and shoulders to where the head is joined on
    const back = this.threads.back!;
    const [rump, h, loin, ribs, c, nape, skull] = back.at as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    h.copy(hips.at);
    c.copy(chest.at);
    rump.copy(h).addScaledVector(hips.y, -0.046).addScaledVector(hips.z, -0.006);
    const d = h.distanceTo(c);
    _a.copy(h).addScaledVector(hips.y, d * 0.36);
    _b.copy(c).addScaledVector(chest.y, -d * 0.36);
    // there is always as much of it: with its ends close together it has to go up in the middle
    const flat = p.flat[0]!;
    const arch = (Math.sqrt(0.375 * d * Math.max(0, 0.19 - d)) * 0.8 * (1 - 0.7 * flat) + p.hump[0]!) * 0.889;
    _z.copy(hips.z).add(chest.z).normalize();
    for (const [q, u] of [[loin, 1 / 3], [ribs, 2 / 3]] as const) {
      const w = 1 - u;
      q.set(0, 0, 0).addScaledVector(h, w * w * w).addScaledVector(_a, 3 * w * w * u).addScaledVector(_b, 3 * w * u * u).addScaledVector(c, u * u * u).addScaledVector(_z, arch);
    }
    skull.copy(this.head).addScaledVector(face, -0.018).addScaledVector(crown, -0.012);
    nape.copy(c).addScaledVector(chest.y, 0.046).addScaledVector(chest.z, 0.021);
    nape.add(_a.copy(c).lerp(skull, 0.6)).multiplyScalar(0.5);
    _x.setFromMatrixColumn(this.gaze, 0).negate();
    [0, 0, 1 / 3, 2 / 3, 1].forEach((k, i) => back.right[i]!.copy(hips.x).lerp(chest.x, k));
    back.right[5]!.copy(chest.x).lerp(_x, 0.45);
    back.right[6]!.copy(chest.x).lerp(_x, 0.85);
    this.string(back, (t) => {
      const on = flat * smooth(0.1, 0.8, t) * (1 - smooth(3.6, 4.8, t));
      const air = 1 + 0.014 * this.breath * smooth(1.4, 2.6, t) * (1 - smooth(3.9, 4.8, t));
      return [(1 + 0.13 * on) * air, (1 - 0.13 * on) * air];
    });

    PAWS.forEach((name, i) => {
      const fore = i < 2;
      const side = i % 2 ? 1 : -1;
      const th = this.threads[name]!;
      const f = this.paws[i]!;
      const body = fore ? chest : hips;
      const [top, mid, low, end] = th.at as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
      for (const r of th.right) r.copy(body.x);
      // the paw itself: toes, and what is up when they droop
      const [s, k] = [Math.sin(f.way), Math.cos(f.way)];
      const [u, v] = [Math.sin(f.droop), Math.cos(f.droop)];
      const toes = _y.set(s * v, -u, k * v);
      const over = _z.set(s * u, v, k * u);
      end.copy(f.at).addScaledVector(over, SOLE);
      this.put(`paw_${name}`, _x.crossVectors(toes, over), toes, over, end);
      if (fore) {
        low.copy(end).addScaledVector(toes, lerp(-0.007, -0.026, f.heel)).addScaledVector(over, lerp(0.0235, 0.002, f.heel));
        top.copy(body.at).addScaledVector(body.y, 0.02).addScaledVector(body.z, -0.022).addScaledVector(body.x, 0.028 * side);
        // the blade goes some of the way with the leg
        const ahead = (end.x - top.x) * Math.sin(this.way) + (end.z - top.z) * Math.cos(this.way);
        top.addScaledVector(body.y, 0.026 * Math.tanh((ahead - 0.006) * 7));
        joint(top, low, 0.0675, 0.0751, body.x, -1, 0.25 * side, mid);
      } else {
        const lean = 0.452 + 1.06 * f.heel - 0.5 * f.droop;
        low.copy(end).addScaledVector(UP, 0.0572 * Math.cos(lean)).addScaledVector(_a.set(s, 0, k), -0.0572 * Math.sin(lean));
        top.copy(body.at).addScaledVector(body.y, -0.004).addScaledVector(body.z, -0.016).addScaledVector(body.x, 0.031 * side);
        joint(top, low, 0.0741, 0.0846, body.x, 1, 0.3 * side, mid);
      }
      // what it is lying on does not give way to an elbow either
      if (this.floor) mid.y = Math.max(mid.y, this.floor(mid.x, mid.z) + 0.017);
      _y.copy(mid).sub(top).normalize();
      _x.copy(body.x).addScaledVector(_y, -body.x.dot(_y)).normalize();
      this.put(`mass_${name}`, _x, _y, _z.crossVectors(_x, _y), top);
      this.string(th);
    });

    // its tail sets out from behind and goes its own way
    const tail = this.threads.tail!;
    const [u0, u1, u2, r1, r2] = p.tail as [number, number, number, number, number];
    const from = hips.y;
    const home = Math.atan2(-from.x, -from.z);
    tail.at[0]!.copy(h).addScaledVector(from, -0.022).addScaledVector(hips.z, 0.006);
    for (let i = 0; i < 9; i++) {
      const s = (i + 0.5) / 9;
      const up = bend(u0, u1, u2, s);
      const round = home + bend(0, r1, r2, s);
      const next = tail.at[i + 1]!.copy(tail.at[i]!).addScaledVector(_a.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)), 0.03);
      // the tail gives way, whatever it is lying on does not
      if (this.floor) next.y = Math.max(next.y, this.floor(next.x, next.z) + 0.013);
    }
    _x.copy(hips.x);
    for (let i = 0; i < 10; i++) {
      _y.copy(tail.at[Math.min(9, i + 1)]!).sub(tail.at[Math.max(0, i - 1)]!).normalize();
      tail.right[i]!.copy(_x.addScaledVector(_y, -_x.dot(_y)).normalize());
    }
    this.string(tail);

    // and its head, with everything on it that can move by itself
    const g = this.gaze;
    this.bones.get('head')!.matrix.copy(g).setPosition(this.head);
    for (const [s, n] of [[1, 'L'], [-1, 'R']] as const) {
      const back = p.ears[s > 0 ? 0 : 1]!;
      _m.makeRotationFromEuler(_e.set(-0.5 * back, s * 0.8 * back, -s * 0.3 * back, 'YXZ'));
      this.bones.get(`ear${n}`)!.matrix.multiplyMatrices(g, _m).setPosition(_a.set(s * 0.0325, 0.03, -0.004).applyMatrix4(g).add(this.head));
      const shut = clamp(p.lids[0]!);
      _m.makeScale(1, 1 - 0.9 * shut, 1);
      this.bones.get(`eye${n}`)!.matrix.multiplyMatrices(g, _m).setPosition(_a.set(s * 0.0235, 0.004 - 0.002 * shut, 0.045 + 0.0012 * shut).applyMatrix4(g).add(this.head));
    }
    return this;
  }

  /** Asleep, and a little different every moment of it. breath: -1..1. ear, tail: a twitch of either. */
  dream(breath: number, ear = 0, tail = 0) {
    const at = (n: string) => this.bones.get(n)!.matrix.copy(this.rest.get(n)!);
    at('nap');
    // out to all sides, and up
    at('nap_flank').scale(_a.set(1 + 0.02 * breath, 1 + 0.02 * breath, 1 + 0.05 * breath));
    at('nap_head').multiply(_m.makeRotationX(0.02 * breath).setPosition(0, 0, 0.0015 * breath));
    this.bones.get('nap_ear')!.matrix.multiplyMatrices(this.bones.get('nap_head')!.matrix, _m.copy(this.rest.get('nap_head')!).invert().multiply(this.rest.get('nap_ear')!)).multiply(_m.makeRotationFromEuler(_e.set(-0.3 * ear, 0.5 * ear, 0.15 * ear)));
    at('nap_tip').multiply(_m.makeRotationZ(0.16 * tail));
  }

  /**
   * Asleep it is as good as liquid: wherever its root has been put, it runs down until all of it lies on what is there.
   * `on`: how high that comes up, seen from the front.
   */
  melt(on: (x: number, y: number) => number) {
    const { position: at, scale } = this.root;
    const size = scale.x;
    const base = at.z + size * BASE;
    // how far down it is every few centimetres. It does not get into every fold, and it does not fall off the edge of anything
    const [n, gap] = [13, 0.035];
    const down = Array.from({ length: n * n }, (_, k) => {
      const [x, y] = [((k % n) - (n - 1) / 2) * gap, (Math.floor(k / n) - (n - 1) / 2) * gap];
      let sum = 0;
      for (const a of [-0.02, 0, 0.02]) for (const b of [-0.02, 0, 0.02]) sum += on(at.x + size * (x + a), at.y + size * (y + b));
      const d = (base - sum / 9) / size;
      return d > 0 ? 0.075 * Math.tanh(d / 0.075) : 0.012 * Math.tanh(d / 0.012);
    });
    /** That, and which way it slopes, as soft as can be. */
    const drop = (x: number, y: number): [number, number, number] => {
      const [u, v] = [clamp(x / gap + (n - 1) / 2, 1, n - 2.001), clamp(y / gap + (n - 1) / 2, 1, n - 2.001)];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [[p, dp], [q, dq]] = [soft(u - i), soft(v - j)];
      const out: [number, number, number] = [0, 0, 0];
      for (let b = 0; b < 4; b++)
        for (let a = 0; a < 4; a++) {
          const d = down[(j + b - 1) * n + i + a - 1]!;
          out[0] += d * p[a]! * q[b]!;
          out[1] += (d * dp[a]! * q[b]!) / gap;
          out[2] += (d * p[a]! * dq[b]!) / gap;
        }
      return out;
    };
    const { position, normal, skinIndex } = this.nap.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const skull = this.rest.get('nap_head')!.elements;
    const [whole] = drop(skull[12]!, skull[13]!);
    const hard = this.nap.skeleton.bones.map((b) => b.name === 'nap_head' || b.name === 'nap_ear');
    for (let i = 0; i < position!.count; i++) {
      const [x, y, z] = [this.flat.at.getX(i), this.flat.at.getY(i), this.flat.at.getZ(i)];
      if (hard[skinIndex!.getX(i)]!) {
        position!.setZ(i, z - whole);
        continue;
      }
      const [d, dx, dy] = drop(x, y);
      position!.setZ(i, z - d);
      _a.fromBufferAttribute(this.flat.up, i);
      _a.x += dx * _a.z;
      _a.y += dy * _a.z;
      _a.normalize();
      normal!.setXYZ(i, _a.x, _a.y, _a.z);
    }
    position!.needsUpdate = normal!.needsUpdate = true;
  }

  private put(name: string, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, at: THREE.Vector3) {
    this.bones.get(name)!.matrix.makeBasis(x, y, z).setPosition(at);
  }

  /** Put every bone of a line where it belongs. `girth`: how much wider and thicker than it was made, at t. */
  private string(th: Thread, girth?: (t: number) => [number, number]) {
    const n = th.at.length - 1;
    th.bones.forEach((b, j) => {
      const t = th.ts[j]!;
      const i = Math.min(Math.floor(t), n - 1);
      const u = t - i;
      const [p1, p2] = [th.at[i]!, th.at[i + 1]!];
      const p0 = i ? th.at[i - 1]! : _a.copy(p1).multiplyScalar(2).sub(p2);
      const p3 = i + 2 <= n ? th.at[i + 2]! : _b.copy(p2).multiplyScalar(2).sub(p1);
      for (const k of ['x', 'y', 'z'] as const) {
        const [a, q, r, s] = [p0[k], p1[k], p2[k], p3[k]];
        const e = 2 * a - 5 * q + 4 * r - s;
        const f = 3 * q - a - 3 * r + s;
        _p[k] = (2 * q + (r - a) * u + e * u * u + f * u * u * u) / 2;
        _y[k] = (r - a + 2 * e * u + 3 * f * u * u) / 2;
      }
      _y.normalize();
      _x.copy(th.right[i]!).lerp(th.right[i + 1]!, u);
      _x.addScaledVector(_y, -_x.dot(_y)).normalize();
      _z.crossVectors(_x, _y);
      if (girth) {
        const [wide, thick] = girth(t);
        _x.multiplyScalar(wide);
        _z.multiplyScalar(thick);
      }
      b.matrix.makeBasis(_x, _y, _z).setPosition(_p);
    });
  }
}

/** How much each of the four nearest has to say, `u` of the way from the second to the third, and how that is changing. */
const soft = (u: number): [number[], number[]] => {
  const w = 1 - u;
  return [[(w * w * w) / 6, (4 - 6 * u * u + 3 * u * u * u) / 6, (4 - 6 * w * w + 3 * w * w * w) / 6, (u * u * u) / 6], [(-w * w) / 2, (3 * u * u - 4 * u) / 2, (4 * w - 3 * w * w) / 2, (u * u) / 2]];
};

/** From a over b half way to c. */
const bend = (a: number, b: number, c: number, s: number) => a * (1 - s) * (1 - 2 * s) + b * 4 * s * (1 - s) + c * s * (2 * s - 1);

const _dir = V();
const _out = V();
/**
 * Where the middle joint goes when two bones reach from a to b. It points forwards like a knee (1) or backwards like an elbow (-1), and `splay` of the way out to its right, whichever way the leg goes.
 * If they are not long enough, they stretch: it never snaps straight.
 */
function joint(a: THREE.Vector3, b: THREE.Vector3, la: number, lb: number, right: THREE.Vector3, bends: 1 | -1, splay: number, out: THREE.Vector3) {
  const d = Math.max(1e-4, _dir.copy(b).sub(a).length());
  _dir.divideScalar(d);
  const all = la + lb;
  const slack = all * 0.07;
  const near = Math.abs(la - lb) + 0.004;
  const r = Math.max(near, d > all - slack ? all - slack * Math.exp(-(d - all + slack) / slack) : d);
  const x = (la * la - lb * lb + r * r) / (2 * r);
  const h = Math.sqrt(Math.max(0, la * la - x * x));
  _out.crossVectors(right, _dir).multiplyScalar(bends).normalize().addScaledVector(right, splay);
  _out.addScaledVector(_dir, -_out.dot(_dir)).normalize();
  return out.copy(a).addScaledVector(_dir, (x * d) / r).addScaledVector(_out, h);
}
