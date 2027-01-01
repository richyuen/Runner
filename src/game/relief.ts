import * as THREE from 'three';

const _v = new THREE.Vector3();

/** The corners of a mesh, where they really are. */
export function corners(m: THREE.Mesh) {
  const p = m.geometry.attributes.position!;
  const out = new Float32Array(p.count * 3);
  m.updateWorldMatrix(true, false);
  const skin = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null;
  if (!skin) {
    for (let i = 0; i < p.count; i++) _v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(out, i * 3);
    return out;
  }
  skin.skeleton.update();
  const b = skin.skeleton.boneMatrices!;
  const at = m.geometry.attributes.skinIndex!;
  const by = m.geometry.attributes.skinWeight!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    for (let c = 0; c < 4; c++) {
      const w = by.getComponent(i, c);
      if (!w) continue;
      const k = at.getComponent(i, c) * 16;
      for (let a = 0; a < 3; a++) out[i * 3 + a]! += w * (b[k + a]! * x + b[k + 4 + a]! * y + b[k + 8 + a]! * z + b[k + 12 + a]!);
    }
  }
  return out;
}

/**
 * How high everything comes up over a small piece of the world, looked at from straight above: a number for every centimetre of it. For somebody who wants to lie down there.
 * `facing`: the floor is stood on end and we look at it from the front. Then x and y are where, and z is how high.
 */
export class Relief {
  private readonly h: Float32Array;
  private readonly nx: number;
  private readonly nz: number;

  constructor(things: readonly THREE.Mesh[], private readonly x0: number, private readonly z0: number, x1: number, z1: number, private readonly step = 0.01, private readonly facing = false) {
    this.nx = Math.ceil((x1 - x0) / step) + 1;
    this.nz = Math.ceil((z1 - z0) / step) + 1;
    this.h = new Float32Array(this.nx * this.nz).fill(-1e3);
    for (const m of things) this.press(m);
  }

  private press(m: THREE.Mesh) {
    const v = corners(m);
    const ix = m.geometry.index!;
    const { x0, z0, step, nx, nz, h } = this;
    const [Y, Z] = this.facing ? [2, 1] : [1, 2];
    for (let t = 0; t < ix.count; t += 3) {
      const [i, j, k] = [ix.getX(t) * 3, ix.getX(t + 1) * 3, ix.getX(t + 2) * 3];
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [v[i]!, v[i + Y]!, v[i + Z]!, v[j]!, v[j + Y]!, v[j + Z]!, v[k]!, v[k + Y]!, v[k + Z]!];
      const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(d) < 1e-12) continue;
      const u0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / step));
      const u1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / step));
      const w0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / step));
      const w1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / step));
      for (let w = w0; w <= w1; w++)
        for (let u = u0; u <= u1; u++) {
          const [x, z] = [x0 + u * step - ax, z0 + w * step - az];
          const p = (x * (cz - az) - (cx - ax) * z) / d;
          const q = ((bx - ax) * z - x * (bz - az)) / d;
          if (p < 0 || q < 0 || p + q > 1) continue;
          const y = ay + p * (by - ay) + q * (cy - ay);
          if (y > h[w * nx + u]!) h[w * nx + u] = y;
        }
    }
  }

  at(x: number, z: number) {
    const u = Math.min(Math.max((x - this.x0) / this.step, 0), this.nx - 1.001);
    const w = Math.min(Math.max((z - this.z0) / this.step, 0), this.nz - 1.001);
    const [i, j] = [Math.floor(u), Math.floor(w)];
    const [a, b] = [u - i, w - j];
    const k = j * this.nx + i;
    const { h, nx } = this;
    return (h[k]! * (1 - a) + h[k + 1]! * a) * (1 - b) + (h[k + nx]! * (1 - a) + h[k + nx + 1]! * a) * b;
  }
}
