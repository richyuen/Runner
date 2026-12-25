import * as THREE from 'three';
import { FX } from '../render/Pipeline';
import { hex, U } from '../render/uniforms';

/** The colour script: one entry per place, nudged by weather as the days go on. */
export interface Look {
  sun: [number, number, number];
  lit: [number, number, number];
  shade: [number, number, number];
  bounce: [number, number, number];
  horizon: string;
  zenith: string;
  glow: string;
  /** density, curve, max, height falloff */
  fog: [number, number, number, number];
  /** weight, strength, wobble px, scraperboard highlights */
  line: [number, number, number, number];
  /** saturation, contrast, lift, vignette */
  grade: [number, number, number, number];
  shadowTint: string;
  lightTint: string;
  hatch: number;
  cloud: number;
  lamps: number;
  shadow: number;
}

export const LOOKS = {
  street: {
    sun: [0.30, 0.66, 0.40], lit: [1.24, 1.17, 1.0], shade: [0.60, 0.68, 0.73], bounce: [0.06, 0.06, 0.055],
    horizon: '#d5d6c6', zenith: '#7d959c', glow: '#fdf2d2', fog: [0.0088, 1.55, 0.97, 0.012],
    line: [1, 0.95, 1.5, 0.3], grade: [0.66, 1.12, 0.03, 0.42], shadowTint: '#20303a', lightTint: '#f8eed4', hatch: 1, cloud: 0.7, lamps: 0.0, shadow: 0.96,
  },
} satisfies Record<string, Look>;

export type LookName = keyof typeof LOOKS;

export function applyLook(l: Look) {
  U.uSunDir.value.set(...l.sun).normalize();
  U.uLit.value.set(...l.lit);
  U.uShade.value.set(...l.shade);
  U.uBounce.value.set(...l.bounce);
  U.uHorizon.value.copy(hex(l.horizon));
  U.uZenith.value.copy(hex(l.zenith));
  U.uSunGlow.value.copy(hex(l.glow));
  U.uFog.value.set(...l.fog);
  U.uHatchAmt.value = l.hatch;
  U.uGlow.value = l.lamps;
  U.uShadowAmt.value = l.shadow;
  FX.uLine.value.set(...l.line);
  FX.uGrade.value.set(...l.grade);
  FX.uShadowTint.value.copy(hex(l.shadowTint));
  FX.uLightTint.value.copy(hex(l.lightTint));
  FX.uCloud.value = l.cloud;
}

export const flat = (h: string) => new THREE.Color(h);
