import * as THREE from 'three';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER } from '../render/Pipeline';
import { PALETTE_INDEX } from '../render/uniforms';

const N = 11;
const SEG = 0.085;

/**
 * Two scarf tails, simulated as chains in the runner's moving frame: forward speed arrives as wind,
 * sidesteps and jumps arrive as the anchor moving. Drawn as a flat ribbon with a little thickness.
 */
export class Scarf {
  readonly mesh: THREE.Mesh;
  private p: THREE.Vector3[][] = [];
  private q: THREE.Vector3[][] = [];
  private pos: Float32Array;
  private nor: Float32Array;
  private anchorPrev = new THREE.Vector3();
  private moved = new THREE.Vector3();
  private t = 0;
  private acc = 0;
  private started = false;

  constructor(heroInst: THREE.Vector4) {
    const verts = 2 * N * 4;
    this.pos = new Float32Array(verts * 3);
    this.nor = new Float32Array(verts * 3);
    const pal = new Float32Array(verts);
    const idx: number[] = [];
    for (let t = 0; t < 2; t++) {
      this.p.push(Array.from({ length: N }, (_, i) => new THREE.Vector3(0, 1.3, i * SEG)));
      this.q.push(Array.from({ length: N }, (_, i) => new THREE.Vector3(0, 1.3, i * SEG)));
      for (let i = 0; i < N; i++) {
        const b = (t * N + i) * 4;
        for (let k = 0; k < 4; k++) pal[b + k] = i === N - 2 ? PALETTE_INDEX.orangedark : PALETTE_INDEX.orange;
        if (i < N - 1) {
          const n = b + 4;
          for (const [a, c] of [[0, 1], [1, 2], [2, 3], [3, 0]] as const) idx.push(b + a, b + c, n + c, b + a, n + c, n + a);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aPal', new THREE.BufferAttribute(pal, 1));
    g.setIndex(idx);
    const mat = new InkMaterial({ doubleSide: true });
    mat.uniforms.uInst!.value = heroInst;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(CAST_LAYER);
  }

  reset() {
    this.started = false;
  }

  /** `anchor` is the knot in world space, `wind` the apparent wind in m/s (mostly +z when running). */
  update(dt: number, anchor: THREE.Vector3, wind: THREE.Vector3, back: THREE.Vector3) {
    if (!this.started) {
      for (const [k, chain] of this.p.entries())
        chain.forEach((v, i) => {
          v.copy(anchor).addScaledVector(back, i * SEG * 0.7).y -= i * SEG * 0.7;
          this.q[k]![i]!.copy(v);
        });
      this.anchorPrev.copy(anchor);
      this.started = true;
    }
    // forward travel is not motion as far as the chain is concerned, and nor is being put somewhere else in no time at all
    const d = this.moved.subVectors(anchor, this.anchorPrev);
    if (dt > 0) d.x = d.y = 0;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < N; i++) {
        this.p[k]![i]!.add(d);
        this.q[k]![i]!.add(d);
      }
    this.anchorPrev.copy(anchor);
    const h = 1 / 120;
    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= h) {
      this.acc -= h;
      this.t += h;
      this.step(h, anchor, wind);
    }
    this.write(back);
  }

  private step(h: number, anchor: THREE.Vector3, wind: THREE.Vector3) {
    const speed = wind.length();
    for (let k = 0; k < 2; k++) {
      const P = this.p[k]!;
      const Q = this.q[k]!;
      const side = k ? 0.05 : -0.04;
      for (let i = 1; i < N; i++) {
        const p = P[i]!;
        const q = Q[i]!;
        const ph = this.t * (13 + speed * 0.5) - i * 0.95 + k * 2.1;
        const flut = Math.min(speed * 3.4, 85) * (i / N);
        const drag = 0.955;
        const vx = (p.x - q.x) * drag;
        const vy = (p.y - q.y) * drag;
        const vz = (p.z - q.z) * drag;
        q.copy(p);
        p.x += vx + (wind.x * 5 + Math.sin(ph) * flut * 0.55 + side * speed * 6) * h * h;
        p.y += vy + (-9 + wind.y * 5 + Math.min(speed * 0.55, 9) + Math.cos(ph * 0.83 + 1) * flut * 0.5) * h * h;
        p.z += vz + wind.z * 5.5 * h * h;
      }
      P[0]!.copy(anchor).x += side * 0.4;
      Q[0]!.copy(P[0]!);
      for (let it = 0; it < 5; it++)
        for (let i = 1; i < N; i++) {
          const a = P[i - 1]!;
          const b = P[i]!;
          const len = SEG * (k ? 0.82 : 1);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
          const f = (d - len) / d;
          const wa = i === 1 ? 0 : 0.42;
          const wb = i === 1 ? 1 : 0.58;
          a.x += dx * f * wa;
          a.y += dy * f * wa;
          a.z += dz * f * wa;
          b.x -= dx * f * wb;
          b.y -= dy * f * wb;
          b.z -= dz * f * wb;
        }
    }
  }

  private write(back: THREE.Vector3) {
    const d = new THREE.Vector3();
    const w = new THREE.Vector3();
    const n = new THREE.Vector3();
    const flat = new THREE.Vector3(back.z, 0, -back.x).normalize();
    for (let k = 0; k < 2; k++) {
      const P = this.p[k]!;
      for (let i = 0; i < N; i++) {
        d.subVectors(P[Math.min(i + 1, N - 1)]!, P[Math.max(i - 1, 0)]!).normalize();
        w.copy(flat).addScaledVector(d, -flat.dot(d));
        // twist a touch along its length so the ribbon turns over in the wind
        n.crossVectors(d, w.normalize());
        const tw = 0.55 * Math.sin(this.t * 5 - i * 0.6 + k * 2);
        w.multiplyScalar(Math.cos(tw)).addScaledVector(n, Math.sin(tw)).normalize();
        n.crossVectors(d, w).normalize();
        const half = 0.030 + 0.022 * Math.min(1, i / 3) + (i === N - 1 ? 0.006 : 0);
        const th = 0.008;
        const o = (k * N + i) * 12;
        const c = P[i]!;
        const set = (j: number, sw: number, sn: number) => {
          this.pos[o + j * 3] = c.x + w.x * half * sw + n.x * th * sn;
          this.pos[o + j * 3 + 1] = c.y + w.y * half * sw + n.y * th * sn;
          this.pos[o + j * 3 + 2] = c.z + w.z * half * sw + n.z * th * sn;
          this.nor[o + j * 3] = n.x * sn + w.x * sw * 0.2;
          this.nor[o + j * 3 + 1] = n.y * sn + w.y * sw * 0.2;
          this.nor[o + j * 3 + 2] = n.z * sn + w.z * sw * 0.2;
        };
        set(0, -1, 1);
        set(1, 1, 1);
        set(2, 1, -1);
        set(3, -1, -1);
      }
    }
    this.mesh.geometry.attributes.position!.needsUpdate = true;
    this.mesh.geometry.attributes.normal!.needsUpdate = true;
  }
}
