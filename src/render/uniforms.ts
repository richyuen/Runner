import * as THREE from 'three';
import palette from './palette.json';
import { makeBristle, makeNoise } from './textures';

export type PaletteName = keyof typeof palette;
export const PALETTE_NAMES = Object.keys(palette) as PaletteName[];
export const PALETTE_INDEX = Object.fromEntries(PALETTE_NAMES.map((n, i) => [n, i])) as Record<PaletteName, number>;

/** Colours are handled as display values throughout: this is paint on paper, not light. */
export const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** Fourth component is the paint's behaviour: 1 = accent (never greyed out), 1.25 = the same, and in the soft light that is kept for her skin, 2 = gives off light, 3 = glass, 4 = pickups: flat, bright, never lost in the fog, 3.75 = the same, for lights that she need not look out for, 5 = other people's skin: hardly hatched, 6 and up = an accent painted onto the colour that many places less five before it in the list, with no line round it. */
const KIND: Partial<Record<PaletteName, number>> = {
  orange: 1, orangedark: 1, blue: 1, bluedark: 1, skin: 1.25, blush: 6, lip: 7, freckle: 8, knit: 6, fold: 6, ginger: 1, tabby: 6,
  lamp: 2, screen: 2, glasslit: 2,
  glass: 3,
  signal: 4, title: 4,
  brake: 3.75, beam: 3.75,
  skin2: 5,
};

/** What cars are painted in. Every one of them that is modelled in `paint` gets one of these, and the more often it is in here, the more often it is on the road. */
export const PAINTS: readonly PaletteName[] = [
  'paper', 'paper', 'paper', 'pale', 'pale', 'pale', 'fog', 'fog', 'cream', 'cream', 'slate', 'slate', 'char', 'busblue', 'busblue', 'denim', 'red', 'red', 'leaf', 'ochre',
];

export const PAL = PALETTE_NAMES.map((n) => {
  const c = hex(palette[n]);
  return new THREE.Vector4(c.x, c.y, c.z, KIND[n] ?? 0);
});

const u = <T>(value: T) => ({ value });

/** Shared by every material, so one write per frame updates the whole world. */
export const U = {
  uTime: u(0),
  uBoil: u(new THREE.Vector2()),
  uPal: u(PAL),
  uNoise: u(makeNoise() as THREE.Texture),
  uBristle: u(makeBristle() as THREE.Texture),
  uSunDir: u(new THREE.Vector3(0.45, 0.6, -0.55).normalize()),
  uLit: u(new THREE.Vector3(1.1, 1.05, 0.93)),
  uShade: u(new THREE.Vector3(0.5, 0.57, 0.62)),
  uBounce: u(new THREE.Vector3(0.05, 0.05, 0.045)),
  uHorizon: u(hex('#cfd2c4')),
  uZenith: u(hex('#7f9399')),
  uSunGlow: u(hex('#fbeecb')),
  /** x: density, y: curve, z: maximum, w: height falloff */
  uFog: u(new THREE.Vector4(0.0075, 1.5, 0.96, 0.02)),
  /** How far back the camera stands from where she is, in metres, when it looks at her from the side. Haze begins there, and pens are weighed from there. */
  uBack: u(0),
  /** x: sideways curve, y: vertical curve, z: flat distance ahead, w: player z */
  uBend: u(new THREE.Vector4(0, 0, 8, 0)),
  uHatchAmt: u(1),
  /** The width of one pixel of a 1080p page, in pixels of the drawing. Every pen is measured in these. */
  uPen: u(1),
  uGlow: u(1),
  /** Crowd lean from the train: x sideways, y fore-aft, z jitter */
  uSway: u(new THREE.Vector3()),
  uShadowMap: u(null as THREE.Texture | null),
  uShadowPad: { value: 0.05 },
  /** How much ground one dot of the shadow map covers, in metres. */
  uShadowTexel: { value: 0.017 },
  uShadowMat: u(new THREE.Matrix4()),
  uShadowAmt: u(1),
  /** Half a pen's width per metre of depth: keeps cables and twigs from breaking up into dashes. */
  uThin: u(0.001),
  /** What has settled on anything facing up: its colour, and how much of it there is, 0..1 */
  uCover: u(new THREE.Vector4(1, 1, 1, 0)),
  /** 0 dry, 1 pouring. */
  uWet: u(0),
};

/** The same two again for what is seen through a window: it snows out there, not in here. */
export const OUTSIDE = { uCover: u(new THREE.Vector4(1, 1, 1, 0)), uWet: u(0) };
