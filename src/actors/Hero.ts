import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { InkMaterial } from '../render/InkMaterial';
import { mergeByPalette } from '../render/Assets';
import { PAL, PALETTE_INDEX } from '../render/uniforms';
import { CAST_LAYER } from '../render/Pipeline';
import { Scarf } from './Scarf';
import { clamp, damp } from '../core/math';

export type ClipName = 'run' | 'jump' | 'vault' | 'slide' | 'trip' | 'fall' | 'idle' | 'hang' | 'reach' | 'lunge' | 'bike' | 'drop' | 'crouch';

export type FaceName = 'plain' | 'brush';

/** Pose playback at a hand-drawn frame rate; the body still moves on every rendered frame. */
const POSE_FPS = 24;
const _v = new THREE.Vector3();

/** The commuter: skinned mesh, clip blending, smear and scarf. Owns no gameplay rules. */
export class Hero {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly scarf: Scarf;
  readonly mesh: THREE.SkinnedMesh;
  private faces: Record<FaceName, THREE.Mesh>;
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

  constructor(gltf: GLTF, faces: Record<FaceName | 'bare', THREE.BufferGeometry>) {
    const rig = gltf.scene.getObjectByName('Runner')!;
    const parts: THREE.SkinnedMesh[] = [];
    rig.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && parts.push(o as THREE.SkinnedMesh));
    const holder = parts[0]!.parent!;
    const geo = mergeByPalette(holder === rig ? parts[0]! : holder, true);
    const skeleton = parts[0]!.skeleton;
    const mat = new InkMaterial({ smear: true, uniforms: { uSmear: this.smear, uSmearC: this.smearC } });
    mat.uniforms.uInst!.value = this.inst;
    this.mesh = new THREE.SkinnedMesh(geo, mat);
    this.mesh.bind(skeleton, new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(CAST_LAYER);
    for (const p of parts) p.removeFromParent();
    if (holder !== rig) holder.removeFromParent();
    rig.add(this.mesh);
    this.body.add(rig);
    this.root.add(this.body);
    this.chest = rig.getObjectByName('chest')!;
    this.head = rig.getObjectByName('head')!;
    this.neck = skeleton.boneInverses[skeleton.bones.indexOf(this.head as THREE.Bone)]!;
    const skin = new InkMaterial({ smear: true, face: true, uniforms: { uSmear: this.smear, uSmearC: this.smearC, uPull: this.pull, uBlush: { value: PAL[PALETTE_INDEX.blush] } } });
    skin.uniforms.uInst!.value = this.inst;
    const hang = (g: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(g, skin);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.layers.enable(CAST_LAYER);
      this.head.add(m);
      return m;
    };
    this.faces = { plain: hang(faces.plain), brush: hang(faces.brush) };
    this.bare = hang(faces.bare);
    this.bare.matrix.copy(this.neck);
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

  /** Which face she is wearing. With a brush in it: how far out it drags her cheek, 0..1, and on which side (1 is her right). */
  face(name: FaceName, pull = 0, side = 1) {
    for (const [k, m] of Object.entries(this.faces)) {
      m.visible = k === name;
      m.matrix.copy(this.neck).scale(_v.set(side, 1, 1));
    }
    this.pull.value = pull;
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

  snap() {
    for (const k of this.weights.keys()) this.weights.set(k, k === this.clip ? 1 : 0);
    this.scarf.reset();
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
        const loop = k === 'run' || k === 'idle' || k === 'bike' || k === 'slide';
        a.time = loop ? ((this.time % d) + d) % d : clamp(this.time, 0, d - 1e-4);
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
