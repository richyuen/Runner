import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { InkMaterial } from '../render/InkMaterial';
import { mergeByPalette } from '../render/Assets';
import { PAL, PALETTE_INDEX } from '../render/uniforms';
import { CAST_LAYER } from '../render/Pipeline';
import { Scarf } from './Scarf';
import { clamp, damp } from '../core/math';

export type ClipName = 'run' | 'jump' | 'vault' | 'slide' | 'trip' | 'fall' | 'idle' | 'hang' | 'reach' | 'lunge' | 'bike' | 'drop' | 'crouch' | 'push' | 'type' | 'trudge' | 'weary' | 'topple' | 'getup' | 'mount' | 'brace' | 'shove';
/** Those that go round and round. */
const LOOPS = new Set<ClipName>(['run', 'idle', 'bike', 'slide', 'push', 'type', 'trudge', 'weary', 'brace']);

export type FaceName = 'plain' | 'brush' | 'press' | 'smile' | 'sleep';

/** Pose playback at a hand-drawn frame rate; the body still moves on every rendered frame. */
const POSE_FPS = 24;
const _v = new THREE.Vector3();

/** The commuter: skinned mesh, clip blending, smear and scarf. Owns no gameplay rules. */
export class Hero {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly scarf: Scarf;
  readonly mesh: THREE.SkinnedMesh;
  /** Her backpack and her scarf, which she takes off when she gets home. */
  private pack: THREE.SkinnedMesh;
  private loop: THREE.SkinnedMesh;
  private faces: Partial<Record<FaceName, THREE.Mesh>> = {};
  private skin: InkMaterial;
  /** Where her face goes, in the bones' own space: it was drawn on the head as it stands in the rest pose. */
  private neck: THREE.Matrix4;
  private pull = { value: 0 };
  private cap: THREE.Object3D;
  private capAt = new THREE.Vector3();
  /** What is under the hat. */
  private bare: THREE.Mesh;
  private up = 0;
  private flat = 1;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<ClipName, THREE.AnimationAction>();
  private clip: ClipName = 'idle';
  private time = 0;
  private weights = new Map<ClipName, number>();
  private fade = 20;
  private poseClock = 0;
  readonly smear = { value: new THREE.Vector3() };
  private smearC = { value: new THREE.Vector3() };
  private inst = new THREE.Vector4(1, 0, 0, 0);
  private knot = new THREE.Vector3();
  private chest: THREE.Object3D;
  readonly head: THREE.Object3D;
  readonly handR: THREE.Object3D;
  readonly armR: THREE.Object3D;
  private back = new THREE.Vector3(0, 0, 1);
  /** Playback rate multiplier applied by the caller for each clip. */
  rate = 1;

  constructor(gltf: GLTF, faces: Record<'plain' | 'brush' | 'bare', THREE.BufferGeometry>) {
    const rig = gltf.scene.getObjectByName('Runner')!;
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
      part.removeFromParent();
      rig.add(m);
      return m;
    };
    this.mesh = sew('RunnerMesh');
    this.pack = sew('RunnerBag');
    this.loop = sew('RunnerScarf');
    this.body.add(rig);
    this.root.add(this.body);
    this.chest = rig.getObjectByName('chest')!;
    this.head = rig.getObjectByName('head')!;
    this.neck = skeleton.boneInverses[skeleton.bones.indexOf(this.head as THREE.Bone)]!;
    this.skin = new InkMaterial({ smear: true, face: true, uniforms: { uSmear: this.smear, uSmearC: this.smearC, uPull: this.pull, uBlush: { value: PAL[PALETTE_INDEX.blush] } } });
    this.skin.uniforms.uInst!.value = this.inst;
    this.bare = this.hang(faces.bare);
    this.bare.matrix.copy(this.neck);
    this.learn('plain', faces.plain);
    this.learn('brush', faces.brush);
    this.cap = rig.getObjectByName('cap')!;
    this.capAt.copy(this.cap.position);
    this.face('plain');
    this.hat();
    this.handR = rig.getObjectByName('hand_R')!;
    this.armR = rig.getObjectByName('uparm_R')!;
    this.mixer = new THREE.AnimationMixer(rig);
    for (const c of gltf.animations) {
      const a = this.mixer.clipAction(c);
      a.play();
      a.setEffectiveWeight(0);
      a.timeScale = 0;
      this.actions.set(c.name as ClipName, a);
      this.weights.set(c.name as ClipName, 0);
    }
    this.weights.set('idle', 1);
    this.scarf = new Scarf(this.inst);
  }

  private hang(g: THREE.BufferGeometry) {
    const m = new THREE.Mesh(g, this.skin);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    m.layers.enable(CAST_LAYER);
    this.head.add(m);
    return m;
  }

  /** One more face for her to make. */
  learn(name: FaceName, g: THREE.BufferGeometry) {
    this.faces[name] = this.hang(g);
    this.faces[name].visible = false;
  }

  /** Switch clip. `fade` is in "per second" units: 30 snaps in about two frames, 8 eases. */
  play(name: ClipName, fade = 22, restart = true) {
    if (this.clip === name && !restart) return;
    if (this.clip !== name && restart) this.time = 0;
    this.clip = name;
    this.fade = fade;
  }

  get playing() {
    return this.clip;
  }

  /** Which face she is wearing, and how far whatever has hold of her cheek has got with it, 0..1, and on which side (1 is her right). */
  face(name: FaceName, pull = 0, side = 1) {
    for (const [k, m] of Object.entries(this.faces)) {
      m.visible = k === name;
      m.matrix.copy(this.neck).scale(_v.set(side, 1, 1));
    }
    this.pull.value = pull;
  }

  /** A point of her face as it was drawn (metres to her right, up, and out in front), wherever her head is now. */
  onFace(x: number, y: number, z: number, out: THREE.Vector3) {
    return out.set(x, y, -z).applyMatrix4(this.neck).applyMatrix4(this.head.matrixWorld);
  }

  /** What she has on. Without a scarf its tails are gone as well, until somebody brings them back. */
  wear(bag = true, scarf = true) {
    this.pack.visible = bag;
    this.loop.visible = scarf;
    if (!scarf) this.scarf.mesh.visible = false;
  }

  /** How much of her is lost in the dark, 0..1. */
  dim(v: number) {
    this.inst.z = v;
  }

  /** Her, the other way round and not quite all there: what a dark window makes of her. `hold` it up at some x, and do so again whenever she moves. */
  reflection(dark: number) {
    const inst = new THREE.Vector4(1, 0, dark, 0);
    const mats = [new InkMaterial({ smear: true }), new InkMaterial({ smear: true, face: true, uniforms: { uPull: { value: 0 }, uBlush: this.skin.uniforms.uBlush! } }), new InkMaterial({ doubleSide: true })] as const;
    for (const m of mats) m.uniforms.uInst!.value = inst;
    const root = new THREE.Group();
    const twins: [THREE.Object3D, THREE.Object3D | null][] = [];
    const add = (m: THREE.Mesh, of: THREE.Object3D | null) => {
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      m.frustumCulled = false;
      root.add(m);
      twins.push([m, of]);
    };
    for (const of of [this.mesh, this.pack, this.loop]) {
      const m = new THREE.SkinnedMesh(of.geometry, mats[0]);
      // her bones put it where she is, and only then is it turned over
      m.bindMode = 'detached';
      m.bind(of.skeleton, new THREE.Matrix4());
      add(m, null);
    }
    add(new THREE.Mesh(this.faces.plain!.geometry, mats[1]), this.faces.plain!);
    add(new THREE.Mesh(this.scarf.mesh.geometry, mats[2]), this.scarf.mesh);
    const over = new THREE.Matrix4();
    return {
      root,
      mats,
      hold: (x: number, back = 0) => {
        over.makeScale(-1, 1, 1).setPosition(2 * x, 0, back);
        for (const [m, of] of twins) {
          m.matrixWorld.copy(over);
          if (of) m.matrixWorld.multiply(of.matrixWorld);
        }
      },
    };
  }

  /** How far above her head the hat is, and how squashed. At 0 it is on, and at Infinity it is still on its hook. */
  hat(up = 0, flat = 1) {
    this.up = up;
    this.flat = flat;
    this.bare.visible = up > 0;
    this.settle();
  }

  private settle() {
    const here = Number.isFinite(this.up);
    this.cap.scale.set(1 / Math.sqrt(this.flat), this.flat, 1 / Math.sqrt(this.flat)).multiplyScalar(here ? 1 : 1e-4);
    this.cap.position.copy(this.capAt);
    if (here) this.cap.position.y += this.up;
  }

  /** Position in the current clip, 0..1 */
  get phase() {
    const d = this.duration(this.clip);
    return (((this.time % d) + d) % d) / d;
  }

  /** No blending from whatever she was doing before. `still`: and nothing of that left in her scarf either. */
  snap(still = true) {
    for (const k of this.weights.keys()) this.weights.set(k, k === this.clip ? 1 : 0);
    if (still) this.scarf.reset();
  }

  /** Set the current clip's position directly, 0..1. */
  seek(t: number) {
    this.time = t * this.duration(this.clip);
  }

  duration(name: ClipName) {
    return this.actions.get(name)!.getClip().duration;
  }

  update(dt: number, wind: THREE.Vector3) {
    this.time += dt * this.rate;
    let sum = 0;
    for (const [k, w] of this.weights) {
      const v = damp(w, k === this.clip ? 1 : 0, this.fade, dt);
      this.weights.set(k, v < 0.002 ? 0 : v);
      sum += this.weights.get(k)!;
    }
    this.poseClock += dt;
    if (this.poseClock >= 1 / POSE_FPS || dt === 0) {
      this.poseClock = dt === 0 ? 0 : this.poseClock % (1 / POSE_FPS);
      for (const [k, w] of this.weights) {
        const a = this.actions.get(k)!;
        a.setEffectiveWeight(w / sum);
        if (k !== this.clip) continue;
        const d = a.getClip().duration;
        a.time = LOOPS.has(k) ? ((this.time % d) + d) % d : clamp(this.time, 0, d - 1e-4);
      }
      this.mixer.update(0);
      this.settle();
    }
    this.root.updateMatrixWorld(true);
    this.smearC.value.setFromMatrixPosition(this.chest.matrixWorld);
    this.knot.set(0, 0.17, 0.1).applyMatrix4(this.chest.matrixWorld);
    this.back.set(0, 0, 1).transformDirection(this.root.matrixWorld);
    this.scarf.update(dt, this.knot, wind, this.back);
  }
}
