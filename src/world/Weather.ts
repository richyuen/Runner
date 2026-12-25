import * as THREE from 'three';
import { InkMaterial } from '../render/InkMaterial';
import { PALETTE_INDEX } from '../render/uniforms';
import type { Weather } from './looks';

const N = 900;
/** How many of them are in the air. */
const THICK: Partial<Record<Weather, number>> = { rain: N, snow: 800, sand: 420 };
const BOX = new THREE.Vector3(18, 11, 34);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();

/** Rain and snow: a box of flecks that wraps around the camera. */
export class Sky {
  readonly mesh: THREE.InstancedMesh;
  private p: THREE.Vector3[] = [];
  private k: number[] = [];
  kind: Weather = 'clear';

  constructor() {
    const g = new THREE.OctahedronGeometry(1, 0) as THREE.BufferGeometry;
    const n = g.attributes.position!.count;
    g.deleteAttribute('uv');
    g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(n).fill(PALETTE_INDEX.paper), 1));
    // numbered past the runner: the smear pass leaves them alone, and the ink pass knows not to outline them
    const inst = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) inst[i * 4] = 1.1;
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    this.mesh = new THREE.InstancedMesh(g, new InkMaterial(), N);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < N; i++) {
      this.p.push(new THREE.Vector3(Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z));
      this.k.push(Math.random());
    }
  }

  set(kind: Weather, visible: boolean) {
    this.kind = kind;
    this.mesh.count = THICK[kind] ?? 0;
    this.mesh.visible = visible && this.mesh.count > 0;
  }

  /** `wind` is the apparent wind past the camera, m/s. */
  update(dt: number, cam: THREE.Vector3, wind: THREE.Vector3) {
    if (!this.mesh.visible) return;
    const rain = this.kind === 'rain';
    const sand = this.kind === 'sand';
    const fall = rain ? -21 : sand ? -0.6 : -2.6;
    _d.set((sand ? 9 : 1.2) + wind.x, fall, wind.z).normalize();
    _q.setFromUnitVectors(_up, _d);
    const speed = Math.hypot(wind.z, fall);
    for (let i = 0; i < this.mesh.count; i++) {
      const p = this.p[i]!;
      const k = this.k[i]!;
      p.x += (sand ? 9 : rain ? 1.2 : Math.sin(p.y * 1.3 + k * 40) * 1.4) * dt;
      p.y += fall * (0.8 + k * 0.4) * dt;
      // the box travels with the camera, so forward motion is the world coming the other way
      const wx = (((p.x - cam.x) % BOX.x) + BOX.x) % BOX.x;
      const wy = (((p.y - cam.y) % BOX.y) + BOX.y) % BOX.y;
      const wz = (((p.z - cam.z) % BOX.z) + BOX.z) % BOX.z;
      _p.set(cam.x + wx - BOX.x / 2, cam.y + wy - BOX.y * 0.42, cam.z + wz - BOX.z + 1.5);
      // never thinner than a pen can draw, nor thicker than one when it passes right by the eye
      const away = _p.distanceTo(cam);
      const pen = Math.min(Math.max(0.005, away * 0.0011), away * 0.0019);
      if (rain) _s.set(pen, 0.22 + speed * 0.013 * k, pen);
      else if (sand) _s.set(pen * 1.3, 0.05 + speed * 0.014 * k, pen * 1.3);
      else {
        const r = Math.min(Math.max(pen, 0.018 + k * 0.02), away * 0.009);
        _s.set(r, r + speed * 0.0022, r);
      }
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
