import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PALETTE_INDEX, type PaletteName } from './uniforms';

/**
 * Loads the GLBs written by tools/blender. Each material is named after a palette slot, so every
 * part collapses into one geometry with a per-vertex palette index: one draw call per prop.
 */
export class Assets {
  private loader = new GLTFLoader();
  readonly geo = new Map<string, THREE.BufferGeometry>();

  async kit(url: string) {
    const gltf = await this.loader.loadAsync(url);
    gltf.scene.updateMatrixWorld(true);
    for (const root of [...gltf.scene.children]) this.geo.set(root.name, mergeByPalette(root));
  }

  async rig(url: string) {
    const gltf = await this.loader.loadAsync(url);
    return gltf;
  }

  has(name: string) {
    return this.geo.has(name);
  }

  get(name: string) {
    const g = this.geo.get(name);
    if (!g) throw new Error(`Missing asset "${name}"`);
    return g;
  }
}

const slotOf = (m: THREE.Mesh) => {
  const name = ((m.material as THREE.Material).name || '').replace(/^P_/, '') as PaletteName;
  return PALETTE_INDEX[name] ?? 0;
};

export function mergeByPalette(root: THREE.Object3D, skinned = false): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; slot: number; m: THREE.Matrix4 }[] = [];
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  // keep the root's own rotation/scale but drop its position: props are authored around their own origin
  const base = new THREE.Matrix4().copy(root.matrixWorld).setPosition(0, 0, 0);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) parts.push({ g: m.geometry, slot: slotOf(m), m: skinned ? new THREE.Matrix4() : base.clone().multiply(inv).multiply(m.matrixWorld) });
  });
  let nv = 0;
  let ni = 0;
  for (const p of parts) {
    nv += p.g.attributes.position!.count;
    ni += p.g.index ? p.g.index.count : p.g.attributes.position!.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const pal = new Float32Array(nv);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const si = skinned ? new Uint16Array(nv * 4) : null;
  const sw = skinned ? new Float32Array(nv * 4) : null;
  // her face has more to say about each of its points than a colour
  const more = (['_wash', '_pull'] as const).filter((n) => parts[0]!.g.attributes[n]).map((n) => ({ n, to: new Float32Array(nv * 3) }));
  let v = 0;
  let k = 0;
  const a = new THREE.Vector3();
  for (const p of parts) {
    const P = p.g.attributes.position!;
    const N = p.g.attributes.normal!;
    const nm = new THREE.Matrix3().getNormalMatrix(p.m);
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i).applyMatrix4(p.m).toArray(pos, (v + i) * 3);
      a.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, (v + i) * 3);
      pal[v + i] = p.slot;
      for (const { n, to } of more) a.fromBufferAttribute(p.g.attributes[n]!, i).toArray(to, (v + i) * 3);
      if (si && sw) {
        const J = p.g.attributes.skinIndex!;
        const W = p.g.attributes.skinWeight!;
        for (let c = 0; c < 4; c++) {
          si[(v + i) * 4 + c] = J.getComponent(i, c);
          sw[(v + i) * 4 + c] = W.getComponent(i, c);
        }
      }
    }
    if (p.g.index) for (let i = 0; i < p.g.index.count; i++) idx[k++] = p.g.index.getX(i) + v;
    else for (let i = 0; i < P.count; i++) idx[k++] = v + i;
    v += P.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aPal', new THREE.BufferAttribute(pal, 1));
  for (const { n, to } of more) g.setAttribute(n === '_wash' ? 'aWash' : 'aPull', new THREE.BufferAttribute(to, 3));
  if (si && sw) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
