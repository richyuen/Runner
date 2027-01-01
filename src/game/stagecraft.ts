import * as THREE from 'three';
import { clamp } from '../core/math';
import { type InkOptions, InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER, FX, SUN_SPAN } from '../render/Pipeline';
import { U } from '../render/uniforms';
import type { Game } from './Game';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FORWARD = V(0, 0, -1);

export type Prop = THREE.Mesh<THREE.BufferGeometry, InkMaterial>;

/** An empty floor, a light, a camera, and whatever has been carried in from the wings. Every staged scene is made of these. */
export class Stagecraft {
  protected pos = V();
  protected look = V();
  /** By how much the last shot overran its beat, for the next one to make up. */
  protected over = 0;

  constructor(
    protected g: Game,
    /** Those who share a floor clear it for each other. */
    readonly set = new THREE.Group(),
    protected solid: InkMaterial[] = [],
  ) {}

  protected prop(name: string, seed = 0.31, dark = 0, parent: THREE.Object3D = this.set, how: InkOptions = {}): Prop {
    const mat = new InkMaterial(how);
    mat.uniforms.uInst!.value = new THREE.Vector4(seed, 0, dark, 0);
    this.solid.push(mat);
    const m = new THREE.Mesh(this.g.assets.get(name), mat);
    m.layers.enable(CAST_LAYER);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  }

  protected strike() {
    this.set.clear();
    for (const m of this.solid) {
      m.dispose();
      m.shadow.dispose();
    }
    this.solid.length = 0;
    this.g.hero.face('plain');
    this.g.hero.hat();
    this.g.hero.wear();
  }

  /** Clear the floor for a staged scene. `span` is how much of it the sun's shadows need to cover. */
  protected stage(look: Parameters<Game['look']>[0], span = SUN_SPAN) {
    const g = this.g;
    g.fresh = true;
    FX.span = span;
    g.state = 'cut';
    g.skip = false;
    g.staged = true;
    g.stage.root.visible = g.outside.root.visible = false;
    g.sky.set('clear', false);
    g.bits.clear();
    this.strike();
    g.look(look);
    U.uBend.value.set(0, 0, 8, 0);
    U.uSway.value.set(0, 0, 0);
    g.drift.set(0, 0, 0);
    FX.uFoe.value.set(0.5, 0.52);
    g.hero.root.visible = g.hero.scarf.mesh.visible = false;
    g.hero.root.rotation.set(0, 0, 0);
    g.hero.root.scale.setScalar(1);
    g.hero.body.rotation.set(0, 0, 0);
    g.hero.smear.value.set(0, 0, 0);
    g.bike.root.visible = false;
    FX.shutter = 1 / 72;
    g.aim(0, 0, 0);
  }

  protected cast(clip: Parameters<Game['hero']['play']>[0], x: number, y: number, z: number, ry = 0) {
    const h = this.g.hero;
    h.root.visible = h.scarf.mesh.visible = true;
    h.root.position.set(x, y, z);
    h.root.rotation.set(0, ry, 0);
    h.root.scale.setScalar(1);
    h.rate = 1;
    h.play(clip, 60, true);
    h.snap();
    h.update(0, V());
  }

  /** Let her scarf hang, or fly, for a while before the curtain goes up. */
  protected settle(wind = V()) {
    for (let i = 0; i < 40; i++) this.g.hero.update(1 / 60, wind);
  }

  protected cam(dt: number, px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov: number, roll = 0, near?: number) {
    this.g.rig.shot(dt, this.pos.set(px, py, pz), this.look.set(lx, ly, lz), fov, roll, near);
  }

  /** Upright, the words and the card are at the foot of the page: 1 where what matters has to sit higher up. */
  protected get raised() {
    return this.g.rig.upright ? 1 : 0;
  }

  /** Her arm reaching from one point to another: the sleeve stretches, the hand does not. */
  protected arm(seed = 1) {
    const root = new THREE.Group();
    this.set.add(root);
    const sleeve = this.prop('sleeve', seed, 0, root);
    const hand = this.prop('hand', seed, 0, root);
    return {
      root,
      hand,
      reach(from: THREE.Vector3, to: THREE.Vector3, twist = 0) {
        const d = to.clone().sub(from);
        const len = Math.max(0.05, d.length() - 0.13);
        root.position.copy(from);
        root.quaternion.setFromUnitVectors(FORWARD, d.normalize());
        root.rotateZ(twist);
        // stretched thin, like chewing gum
        const thin = clamp(1.25 / Math.sqrt(len), 0.5, 1.15);
        sleeve.scale.set(thin, thin, len);
        hand.position.set(0, 0, -len - 0.01);
      },
    };
  }
}
