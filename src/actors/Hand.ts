import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clamp, easeInOut, lerp, smooth } from '../core/math';
import { mergeByPalette } from '../render/Assets';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';

/** How far each part of a finger is bent when they are all round something 33 mm thick, in degrees: as far as it goes before it touches that. */
const ROUND = { i: [67, 78, 26], m: [75, 75, 42], r: [71, 72, 40], p: [54, 68, 26] } as const;
type Digit = keyof typeof ROUND;
/** How they are held out towards it: as wide as they go. */
const OUT: Record<Digit, { bend: readonly [number, number, number]; apart: number }> = {
  i: { bend: [-4, 15, 10], apart: 9 },
  m: { bend: [-9, 13, 9], apart: 1.5 },
  r: { bend: [-7, 16, 11], apart: -5 },
  p: { bend: [-13, 18, 12], apart: -14 },
};
/** The little finger gets there first. */
const ORDER: readonly Digit[] = ['p', 'r', 'm', 'i'];
const RAD = Math.PI / 180;

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** Her right hand, filling the page: palm down, with its fingers towards -z and its thumb at -x. It can take hold of things. */
export class Hand {
  readonly root = new THREE.Group();
  /** The middle of what it has hold of, which runs along x: the hand turns about that. */
  static readonly GRIP = new THREE.Vector3(0, -0.0315, -0.078);
  private bones = new Map<string, { bone: THREE.Bone; rest: THREE.Quaternion }>();
  private smear = { value: new THREE.Vector3() };
  private smearC = { value: new THREE.Vector3() };
  private rig: THREE.Object3D;

  constructor(gltf: GLTF) {
    this.rig = gltf.scene.getObjectByName('Hand')!;
    const part = this.rig.getObjectByName('HandMesh')!;
    let skeleton!: THREE.Skeleton;
    part.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (skeleton = (o as THREE.SkinnedMesh).skeleton));
    const mat = new InkMaterial({ smear: true, uniforms: { uSmear: this.smear, uSmearC: this.smearC } });
    mat.uniforms.uInst!.value = new THREE.Vector4(1, 0, 0, 0);
    const m = new THREE.SkinnedMesh(mergeByPalette(part, true), mat);
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.layers.enable(CAST_LAYER);
    part.removeFromParent();
    for (const bone of skeleton.bones) this.bones.set(bone.name, { bone, rest: bone.quaternion.clone() });
    this.rig.position.copy(Hand.GRIP).negate();
    this.rig.add(m);
    this.root.add(this.rig);
  }

  /** Every joint is turned about the axes of its own bone: bending is x. */
  private turn(name: string, x: number, y = 0, z = 0) {
    const { bone, rest } = this.bones.get(name)!;
    bone.quaternion.copy(rest).multiply(_q.setFromEuler(_e.set(x * RAD, y * RAD, z * RAD)));
  }

  /**
   * `k`: 0 is stretched out towards it, and 1 is round it. `squeeze`: how hard it then holds on, 0..1.
   * `wrist`: which way the forearm goes off, in degrees: down, and towards her thumb. `smear`: what it leaves behind, in metres.
   */
  pose(k: number, squeeze = 0, wrist: readonly [number, number] = [0, 0], smear?: THREE.Vector3) {
    for (const [n, d] of ORDER.entries()) {
      const at = clamp((k - n * 0.09) / 0.73);
      // the tips only curl in once the rest of it is on its way down
      const near = easeInOut(at);
      const tips = smooth(0.25, 1, at);
      const { bend, apart } = OUT[d];
      const to = ROUND[d];
      this.turn(`${d}1`, -lerp(bend[0], to[0] + squeeze * 1.5, near), 0, lerp(apart, 0, near));
      this.turn(`${d}2`, -lerp(bend[1], to[1] + squeeze * 2, tips));
      this.turn(`${d}3`, -lerp(bend[2], to[2] + squeeze * 7, tips));
    }
    const t = easeInOut(clamp((k - 0.2) / 0.8));
    this.turn('t1', lerp(14, -18, t), 0, lerp(-16, 20, t));
    this.turn('t2', lerp(2, -20, t));
    this.turn('t3', lerp(-4, -26 - squeeze * 8, t));
    this.turn('arm', -wrist[0], 0, wrist[1]);
    this.root.updateMatrixWorld(true);
    this.smearC.value.setFromMatrixPosition(this.root.matrixWorld);
    if (smear) this.smear.value.copy(smear);
    else this.smear.value.set(0, 0, 0);
  }
}
