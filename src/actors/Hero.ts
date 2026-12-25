import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { InkMaterial } from '../render/InkMaterial';
import { mergeByPalette } from '../render/Assets';
import { CAST_LAYER } from '../render/Pipeline';
import { Scarf } from './Scarf';
import { clamp, damp } from '../core/math';

export type ClipName = 'run' | 'jump' | 'vault' | 'slide' | 'trip' | 'fall' | 'idle' | 'hang' | 'reach' | 'bike';

/** Pose playback at a hand-drawn frame rate; the body still moves on every rendered frame. */
const POSE_FPS = 24;

/** The commuter: skinned mesh, clip blending, smear and scarf. Owns no gameplay rules. */
export class Hero {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly scarf: Scarf;
  readonly mesh: THREE.SkinnedMesh;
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

  constructor(gltf: GLTF) {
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
    }
    this.root.updateMatrixWorld(true);
    this.smearC.value.setFromMatrixPosition(this.chest.matrixWorld);
    this.knot.set(0, 0.17, 0.1).applyMatrix4(this.chest.matrixWorld);
    this.back.set(0, 0, 1).transformDirection(this.root.matrixWorld);
    this.scarf.update(dt, this.knot, wind, this.back);
  }
}
