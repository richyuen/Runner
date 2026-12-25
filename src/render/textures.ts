import * as THREE from 'three';
import { Rng, TAU } from '../core/math';

/** All textures are drawn at start-up; the game ships no image files. */

function dataTexture(data: Uint8Array, w: number, h: number, mip = true) {
  const t = new THREE.DataTexture(data as unknown as Uint8Array<ArrayBuffer>, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mip;
  t.anisotropy = mip ? 4 : 1;
  t.needsUpdate = true;
  return t;
}

/** Tileable value noise with `oct` octaves, starting at `freq` cells across. */
function fbm(size: number, freqX: number, freqY: number, oct: number, rng: Rng) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < oct; o++) {
    const fx = freqX << o;
    const fy = freqY << o;
    const g = new Float32Array(fx * fy);
    for (let i = 0; i < g.length; i++) g[i] = rng.next();
    for (let y = 0; y < size; y++) {
      const v = (y / size) * fy;
      const y0 = Math.floor(v);
      let ty = v - y0;
      ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const u = (x / size) * fx;
        const x0 = Math.floor(u);
        let tx = u - x0;
        tx = tx * tx * (3 - 2 * tx);
        const a = g[(y0 % fy) * fx + (x0 % fx)]!;
        const b = g[(y0 % fy) * fx + ((x0 + 1) % fx)]!;
        const c = g[((y0 + 1) % fy) * fx + (x0 % fx)]!;
        const d = g[((y0 + 1) % fy) * fx + ((x0 + 1) % fx)]!;
        out[y * size + x]! += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
    }
    total += amp;
    amp *= 0.5;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < out.length; i++) {
    out[i]! /= total;
    lo = Math.min(lo, out[i]!);
    hi = Math.max(hi, out[i]!);
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i]! - lo) / (hi - lo);
  return out;
}

/** R: broad wash blotches, G: finer mottling, B: white noise, A: streaks stretched along X (dry brush). */
export function makeNoise() {
  const S = 256;
  const rng = new Rng(11);
  const r = fbm(S, 4, 4, 5, rng);
  const g = fbm(S, 16, 16, 4, rng);
  const a = fbm(S, 3, 64, 2, rng);
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    d[i * 4] = r[i]! * 255;
    d[i * 4 + 1] = g[i]! * 255;
    d[i * 4 + 2] = rng.next() * 255;
    d[i * 4 + 3] = a[i]! * 255;
  }
  return dataTexture(d, S, S);
}

/**
 * Pen strokes in four densities. R, G and B are increasingly dense vertical hatching (each includes the
 * lighter ones, so tones nest like a real tonal art map); A is a crossing layer.
 */
export function makeHatch() {
  const S = 512;
  const rng = new Rng(23);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.lineCap = 'round';
  const out = new Uint8Array(S * S * 4);
  const grab = (ch: number) => {
    const px = g.getImageData(0, 0, S, S).data;
    for (let i = 0; i < S * S; i++) out[i * 4 + ch] = 255 - px[i * 4]!;
  };
  const stroke = (x: number, y: number, len: number, ang: number, w: number, alpha: number) => {
    const dx = Math.sin(ang);
    const dy = Math.cos(ang);
    const bow = rng.range(-5, 5);
    const n = 5;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx < -90 || cx > S + 90 || cy < -260 || cy > S + 260) continue;
        let px = cx - dx * len * 0.5;
        let py = cy - dy * len * 0.5;
        for (let k = 1; k <= n; k++) {
          const t = k / n;
          const b = Math.sin(t * Math.PI) * bow;
          const nx = cx + dx * len * (t - 0.5) + dy * b;
          const ny = cy + dy * len * (t - 0.5) - dx * b;
          g.strokeStyle = `rgba(0,0,0,${alpha * (0.45 + 0.55 * Math.sin(t * Math.PI))})`;
          g.lineWidth = w * (0.45 + 0.75 * Math.sin(Math.min(1, t * 1.15) * Math.PI));
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(nx, ny);
          g.stroke();
          px = nx;
          py = ny;
        }
      }
  };
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S, S);
  const layer = (n: number, lmin: number, lmax: number, wmin: number, wmax: number, a: number, tilt: number, base = 0) => {
    for (let i = 0; i < n; i++) stroke(rng.range(0, S), rng.range(0, S), rng.range(lmin, lmax), base + rng.range(-tilt, tilt), rng.range(wmin, wmax), a * rng.range(0.6, 1));
  };
  layer(150, 50, 190, 0.9, 2.2, 0.8, 0.07);
  grab(0);
  layer(300, 50, 210, 1.0, 2.6, 0.85, 0.09);
  grab(1);
  layer(620, 60, 230, 1.2, 3.2, 0.9, 0.1);
  grab(2);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S, S);
  layer(330, 50, 200, 1.0, 2.6, 0.85, 0.12, TAU / 4 + 0.35);
  grab(3);
  return dataTexture(out, S, S);
}

/**
 * Bristles for wipes and speed streaks. R: per-row reach (how far each hair extends), G: per-row
 * on/off streaks broken up along X, B: soft streak field, A: paper grain.
 */
export function makeBristle() {
  const S = 512;
  const rng = new Rng(37);
  const reach = new Float32Array(S);
  let run = 0;
  let val = 0;
  for (let y = 0; y < S; y++) {
    if (run-- <= 0) {
      run = rng.int(0, 5);
      val = Math.pow(rng.next(), 1.7);
    }
    reach[y] = val * 0.75 + rng.next() * 0.25;
  }
  const soft = fbm(S, 2, 128, 2, rng);
  const grain = fbm(S, 64, 64, 3, rng);
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    const on = rng.next();
    let seg = 0;
    let ink = 0;
    for (let x = 0; x < S; x++) {
      if (seg-- <= 0) {
        seg = rng.int(30, 160);
        ink = rng.next() < on * 0.55 ? rng.range(0.4, 1) : 0;
      }
      const i = (y * S + x) * 4;
      d[i] = reach[y]! * 255;
      d[i + 1] = ink * 255;
      d[i + 2] = soft[y * S + x]! * 255;
      d[i + 3] = grain[y * S + x]! * 255;
    }
  }
  const t = dataTexture(d, S, S);
  return t;
}
