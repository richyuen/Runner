import * as THREE from 'three';
import type { Assets } from '../render/Assets';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';
import { TAU } from '../core/math';

const WHEEL_R = 0.38;
/** Where the back wheel meets the ground. */
const HEEL = 0.52;

/** Somebody's blue bicycle, borrowed. Drawn with the runner so the smear pass keeps it crisp. */
export class Bike {
  readonly root = new THREE.Group();
  private front = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  private crank: THREE.Mesh;
  steer = 0;

  constructor(assets: Assets) {
    const mat = new InkMaterial();
    mat.uniforms.uInst!.value = new THREE.Vector4(1, 0, 0, 0);
    const part = (name: string, parent: THREE.Object3D) => {
      const m = new THREE.Mesh(assets.get(name), mat);
      m.layers.enable(CAST_LAYER);
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    part('hbike_frame', this.root);
    // steering turns about the head tube
    this.front.position.set(0, 0.8, -0.43);
    this.root.add(this.front);
    const f = part('hbike_front', this.front);
    f.position.set(0, -0.8, 0.43);
    const back = part('hbike_wheel', this.root);
    back.position.set(0, 0.34, 0.52);
    const fw = part('hbike_wheel', this.front);
    fw.position.set(0, 0.34 - 0.8, -0.6 + 0.43);
    this.wheels.push(back, fw);
    this.crank = part('hbike_crank', this.root);
    this.crank.position.set(0, 0.3, -0.02);
    this.root.visible = false;
  }

  /** Up on its back wheel, and over to her side of it: radians. */
  rear(up: number, over: number) {
    this.root.rotation.set(up, 0, -over);
    this.root.position.set(0, HEEL * Math.sin(up), HEEL * (1 - Math.cos(up)));
  }

  /** `pedal` is the position in the pedalling clip, 0..1 */
  update(dt: number, speed: number, pedal: number) {
    for (const w of this.wheels) w.rotation.x -= (speed / WHEEL_R) * dt;
    this.crank.rotation.x = -TAU * pedal;
    this.front.rotation.y = this.steer;
  }
}
