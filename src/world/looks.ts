import { Color } from 'three';
import { FX } from '../render/Pipeline';
import { hex, OUTSIDE, U } from '../render/uniforms';

/** The colour script: one entry per place, nudged by weather as the days go on. */
export interface Look {
  /** Direction towards the sun. */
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
  /** Colour and depth of whatever has settled on the ground, and how wet it is. */
  cover?: [number, number, number, number];
  wet?: number;
}

const street: Look = {
  sun: [0.3, 0.66, 0.4], lit: [1.24, 1.17, 1.0], shade: [0.6, 0.68, 0.73], bounce: [0.06, 0.06, 0.055],
  horizon: '#d5d6c6', zenith: '#7d959c', glow: '#fdf2d2', fog: [0.0088, 1.55, 0.97, 0.012],
  line: [1, 0.95, 1.5, 0.3], grade: [0.66, 1.12, 0.03, 0.42], shadowTint: '#20303a', lightTint: '#f8eed4', hatch: 1, cloud: 0.7, lamps: 0, shadow: 0.96,
};

/** After hours there is one light at a time. What it does not reach is not black, but the blue that is left when everybody has gone. */
const night: Look = {
  sun: [0.1, 0.8, 0.5], lit: [1.22, 1.03, 0.7], shade: [0.46, 0.58, 0.69], bounce: [0.006, 0.01, 0.014],
  horizon: '#1a3141', zenith: '#122430', glow: '#1a3141', fog: [0.006, 1.4, 0.9, 0.0],
  line: [1.15, 1, 1.8, 0.25], grade: [0.8, 1.06, 0.03, 0.5], shadowTint: '#10202a', lightTint: '#fbeccb', hatch: 0.9, cloud: 0, lamps: 0.8, shadow: 1,
};

/** From the side the sun is behind the camera and a little behind her, so that what she runs past is lit and she is as well. Haze starts at her line. */
const side = { sun: [0.5, 0.6, 0.34] as [number, number, number], fog: [0.03, 1.5, 0.97, 0.006] as [number, number, number, number] };

export const LOOKS = {
  street,
  // before the sun has got to it, with last night's rain still on the road: hers is the only colour in it
  streetside: {
    ...street, ...side, lit: [0.86, 0.9, 0.93], shade: [0.46, 0.55, 0.63], horizon: '#a9b5b8', zenith: '#6f858e', glow: '#c9d0cb', fog: [0.04, 1.5, 0.97, 0.006],
    grade: [0.6, 1.16, 0.0, 0.5], shadowTint: '#182831', lightTint: '#eef0e2', hatch: 1.1, wet: 0.7,
  },
  bike: { ...street, sun: [-0.42, 0.52, 0.5], lit: [1.32, 1.2, 0.98], shade: [0.56, 0.65, 0.72], horizon: '#dcd9c4' },
  // three metres further up, with the sun straight ahead: whatever there is to run on is bright, and where there is nothing it is dark
  roofs: { ...street, sun: [0.22, 0.55, -0.8], lit: [1.3, 1.2, 0.99], shade: [0.55, 0.64, 0.71], horizon: '#dcd9c4' },
  bus: {
    sun: [0.84, 0.42, -0.2], lit: [1.42, 1.28, 1.02], shade: [0.62, 0.69, 0.74], bounce: [0.05, 0.05, 0.05],
    horizon: '#dddccb', zenith: '#8ea3a8', glow: '#fff3d6', fog: [0.0105, 1.5, 0.96, 0.0],
    line: [1, 0.95, 1.5, 0.5], grade: [0.62, 1.15, 0.02, 0.5], shadowTint: '#1c2b35', lightTint: '#f8eed4', hatch: 1, cloud: 0.6, lamps: 0.85, shadow: 1,
  },
  station: {
    sun: [-0.62, 0.62, -0.42], lit: [1.34, 1.22, 0.98], shade: [0.56, 0.63, 0.67], bounce: [0.03, 0.035, 0.035],
    horizon: '#a9b6b3', zenith: '#5d7076', glow: '#c9d0c4', fog: [0.0125, 1.5, 0.95, 0.0],
    line: [1, 0.95, 1.5, 0.4], grade: [0.5, 1.2, 0.01, 0.55], shadowTint: '#1a2930', lightTint: '#eef0dc', hatch: 1.05, cloud: 0, lamps: 1, shadow: 1,
  },
  stationside: {
    sun: [0.62, 0.62, 0.3], lit: [1.36, 1.27, 1.07], shade: [0.6, 0.67, 0.72], bounce: [0.03, 0.035, 0.035],
    horizon: '#a9b6b3', zenith: '#5d7076', glow: '#c9d0c4', fog: [0.02, 1.5, 0.9, 0.0],
    line: [1, 0.95, 1.5, 0.4], grade: [0.55, 1.18, 0.01, 0.5], shadowTint: '#1a2930', lightTint: '#faf3e0', hatch: 0.85, cloud: 0, lamps: 1, shadow: 1,
  },
  train: {
    sun: [-0.84, 0.44, 0.16], lit: [1.46, 1.29, 1.0], shade: [0.5, 0.57, 0.63], bounce: [0.04, 0.045, 0.05],
    horizon: '#dedbc9', zenith: '#8fa4a9', glow: '#fff2d2', fog: [0.0135, 1.45, 0.96, 0.0],
    line: [1.05, 0.96, 1.6, 0.62], grade: [0.56, 1.2, 0.0, 0.6], shadowTint: '#17232c', lightTint: '#faeed0', hatch: 1.1, cloud: 0.5, lamps: 0.8, shadow: 1,
  },
  officeside: {
    sun: [0.66, 0.5, 0.42], lit: [1.34, 1.25, 1.04], shade: [0.55, 0.62, 0.66], bounce: [0.04, 0.045, 0.045],
    horizon: '#b9c4c0', zenith: '#8c9c9e', glow: '#e4e2d2', fog: [0.026, 1.5, 0.94, 0.0],
    line: [1, 0.95, 1.5, 0.35], grade: [0.55, 1.14, 0.02, 0.45], shadowTint: '#1d2c34', lightTint: '#f6f1de', hatch: 1, cloud: 0, lamps: 1, shadow: 1,
  },
  bedroom: {
    sun: [0.62, 0.42, 0.62], lit: [1.45, 1.27, 0.98], shade: [0.34, 0.41, 0.47], bounce: [0.03, 0.035, 0.04],
    horizon: '#2a353c', zenith: '#1a2228', glow: '#2a353c', fog: [0.004, 1.4, 0.5, 0.0],
    line: [1.25, 1, 2.2, 0.75], grade: [0.55, 1.18, 0.0, 0.7], shadowTint: '#131d24', lightTint: '#faeccd', hatch: 1.15, cloud: 0, lamps: 0, shadow: 1,
  },
  bathroom: {
    sun: [0.62, 0.42, 0.62], lit: [1.38, 1.25, 1.02], shade: [0.42, 0.49, 0.54], bounce: [0.03, 0.035, 0.04],
    horizon: '#566a76', zenith: '#42545f', glow: '#566a76', fog: [0.004, 1.4, 0.5, 0.0],
    line: [1.2, 1, 2.0, 0.6], grade: [0.55, 1.16, 0.0, 0.6], shadowTint: '#17242d', lightTint: '#f8eed4', hatch: 1.1, cloud: 0, lamps: 0, shadow: 1,
  },
  clockin: {
    sun: [-0.42, 0.5, 0.76], lit: [1.12, 1.05, 0.9], shade: [0.46, 0.53, 0.57], bounce: [0.03, 0.035, 0.035],
    horizon: '#39454b', zenith: '#262f35', glow: '#39454b', fog: [0.004, 1.4, 0.5, 0.0],
    line: [1.2, 1, 1.8, 0.5], grade: [0.56, 1.18, 0.0, 0.6], shadowTint: '#17242c', lightTint: '#f4ecd6', hatch: 1.1, cloud: 0, lamps: 1, shadow: 1,
  },
  stairwell: {
    sun: [0.02, 0.75, 0.66], lit: [1.4, 1.28, 1.04], shade: [0.6, 0.67, 0.72], bounce: [0.03, 0.03, 0.03],
    horizon: '#2b363c', zenith: '#262f35', glow: '#2b363c', fog: [0.066, 1.5, 0.94, 0.0],
    line: [1.1, 1, 1.6, 0.6], grade: [0.55, 1.2, 0.0, 0.55], shadowTint: '#121b21', lightTint: '#f8edd2', hatch: 1.1, cloud: 0, lamps: 1, shadow: 1,
  },
  // the bottom of it, where the light comes in at the front door: that is the way out
  hallway: {
    sun: [0.158, 0.37, -0.9], lit: [1.24, 1.16, 0.98], shade: [0.6, 0.67, 0.72], bounce: [0.03, 0.03, 0.03],
    horizon: '#4a565b', zenith: '#262f35', glow: '#4a565b', fog: [0.05, 1.5, 0.94, 0.0],
    line: [1.1, 1, 1.6, 0.6], grade: [0.6, 1.18, 0.0, 0.5], shadowTint: '#121b21', lightTint: '#f8edd2', hatch: 1.1, cloud: 0, lamps: 1, shadow: 1,
  },
  // the instant she lands: the page is left white, and only what is dark already is on it
  impact: {
    sun: [0.158, 0.37, -0.9], lit: [1.62, 1.6, 1.52], shade: [1.5, 1.48, 1.43], bounce: [0.1, 0.1, 0.09],
    horizon: '#f5eedb', zenith: '#f5eedb', glow: '#f5eedb', fog: [0.11, 2.4, 1.0, 0.0],
    line: [1.3, 1, 1.6, 0], grade: [0.9, 1.3, 0.05, 0.1], shadowTint: '#121b21', lightTint: '#fbf5e4', hatch: 0.3, cloud: 0, lamps: 1, shadow: 1,
  },
  // lit by nothing but her screen
  desk: {
    ...night, sun: [0.1, 0.16, 1], lit: [0.98, 1.1, 1.12], shade: [0.56, 0.7, 0.78], horizon: '#34505c', zenith: '#26404b', glow: '#34505c', fog: [0.08, 1.3, 0.9, 0.0],
    lightTint: '#e2f0ee',
  },
  // that screen, from close by
  screen: {
    sun: [-0.5, 0.74, 0.46], lit: [1.1, 1.06, 0.98], shade: [0.42, 0.52, 0.6], bounce: [0.02, 0.028, 0.034],
    horizon: '#66909e', zenith: '#66909e', glow: '#66909e', fog: [0.0005, 1.4, 0.3, 0.0],
    line: [1.1, 1, 1.8, 0.3], grade: [0.86, 1.1, 0.0, 0.25], shadowTint: '#16262f', lightTint: '#f8eed4', hatch: 1.0, cloud: 0, lamps: 0, shadow: 1,
  },
  // and it turns out to have been the sky
  hill: {
    sun: [-0.5, 0.74, 0.46], lit: [1.16, 1.1, 0.96], shade: [0.42, 0.52, 0.6], bounce: [0.02, 0.028, 0.034],
    horizon: '#6f95a2', zenith: '#3c5d6f', glow: '#6f95a2', fog: [0.0005, 1.4, 0.3, 0.0],
    line: [1.1, 1, 1.8, 0.3], grade: [0.8, 1.12, 0.0, 0.4], shadowTint: '#16262f', lightTint: '#f8eed4', hatch: 1.0, cloud: 0.35, lamps: 0, shadow: 1,
  },
  // all of them, as far as the eye can see
  range: {
    sun: [-0.5, 0.6, 0.5], lit: [1.2, 1.13, 0.98], shade: [0.5, 0.62, 0.7], bounce: [0.02, 0.028, 0.034],
    horizon: '#9db3bb', zenith: '#4a6a7b', glow: '#a9bcc1', fog: [0.0046, 1.6, 0.95, 0.055],
    line: [1.05, 1, 1.6, 0.25], grade: [0.8, 1.12, 0.0, 0.4], shadowTint: '#16262f', lightTint: '#f8eed4', hatch: 1.0, cloud: 0.5, lamps: 0, shadow: 1,
  },
  clockout: { ...night, sun: [0.02, 0.1, 1], lit: [1.2, 1.02, 0.7], shade: [0.34, 0.43, 0.51] },
  nighttrain: {
    ...night, sun: [-0.28, 0.9, -0.1], lit: [1.0, 0.98, 0.9], shade: [0.64, 0.63, 0.6], horizon: '#1a2c36', zenith: '#13222b', glow: '#1a2c36', lightTint: '#f6ead0',
  },
  night: { ...night, lit: [2.1, 1.75, 1.15] },
  // somebody has left the light on in the corridor. (In the shade a floor is just as dark as where there is none)
  doorlight: {
    ...night, sun: [0.05, 0.5, -1], lit: [1.24, 1.07, 0.8], shade: [0.053, 0.171, 0.252], horizon: '#0b222c', zenith: '#0b222c', glow: '#0b222c', lightTint: '#f6dfae', hatch: 0.6, line: [1.1, 0.9, 1.8, 0.2],
  },
  // a bed, and nothing else in the world
  void: {
    ...night, sun: [-0.45, 0.72, 0.55], lit: [0.68, 0.77, 0.81], shade: [0.36, 0.45, 0.51], horizon: '#0b222c', zenith: '#0b222c', glow: '#0b222c', fog: [0.004, 1.4, 0.4, 0.0], lightTint: '#e6ecdf', hatch: 0.8,
  },
  // until somebody comes to see who it is
  home: {
    ...night, sun: [-0.5, 0.42, 0.75], lit: [1.08, 0.94, 0.68], shade: [0.37, 0.39, 0.4], bounce: [0.02, 0.018, 0.012], horizon: '#25302f', zenith: '#1a2526', glow: '#25302f', fog: [0.004, 1.4, 0.4, 0.0],
    grade: [0.86, 1.08, 0.02, 0.5], shadowTint: '#1f2221', lightTint: '#fde6b4', hatch: 0.85,
  },
  asleep: {
    ...night, sun: [-0.42, 0.56, 0.7], lit: [0.4, 0.54, 0.67], shade: [0.26, 0.36, 0.46], horizon: '#14283a', zenith: '#0e1f2c', glow: '#14283a', fog: [0.004, 1.4, 0.4, 0.0],
    shadowTint: '#0d1c28', lightTint: '#c4d9e8', lamps: 0,
  },
  title: {
    sun: [-0.42, 0.2, 0.8], lit: [1.1, 0.98, 0.76], shade: [0.36, 0.43, 0.47], bounce: [0.03, 0.035, 0.035],
    horizon: '#b5c3c4', zenith: '#5f7b87', glow: '#c9d0c6', fog: [0.0023, 1.9, 0.95, 0.0],
    line: [1, 1, 1.5, 0.3], grade: [0.66, 1.18, 0.0, 0.4], shadowTint: '#1d2c35', lightTint: '#f8eed4', hatch: 1.1, cloud: 0.4, lamps: 0.6, shadow: 1,
  },
} satisfies Record<string, Look>;

export type LookName = keyof typeof LOOKS;

export type Weather = 'clear' | 'smog' | 'rain' | 'snow' | 'sand';

const mix3 = (a: readonly number[], k: readonly number[]) => a.map((v, i) => v * k[i]!) as [number, number, number];

const A = new Color();
const B = new Color();

/** Some of the way from one look to another: a lamp coming on, or going out. */
export function between(a: Look, b: Look, k: number): Look {
  const mix = (x: unknown, y: unknown): unknown => {
    if (typeof x === 'number') return x + ((y as number) - x) * k;
    if (typeof x === 'string') return `#${A.set(x).lerp(B.set(y as string), k).getHexString()}`;
    return Array.isArray(x) ? x.map((v, i) => mix(v, (y as unknown[])[i])) : x;
  };
  return Object.fromEntries(Object.entries(a).map(([n, v]) => [n, mix(v, b[n as keyof Look])])) as unknown as Look;
}

/** What the sky is doing today. Only touches places where you can see it. */
export function weathered(l: Look, w: Weather): Look {
  switch (w) {
    case 'smog':
      return { ...l, lit: mix3(l.lit, [0.86, 0.85, 0.84]), shade: mix3(l.shade, [1.1, 1.07, 1.0]), horizon: '#c3beaa', zenith: '#a9a797', glow: '#e4d9b8', fog: [l.fog[0] * 2.6, 1.3, 0.985, l.fog[3] * 0.3], cloud: 0.1, shadow: l.shadow * 0.45 };
    case 'rain':
      return { ...l, lit: mix3(l.lit, [0.74, 0.79, 0.85]), shade: mix3(l.shade, [0.9, 0.95, 1.0]), horizon: '#a8b2b3', zenith: '#5f7078', glow: '#b9c2bf', fog: [l.fog[0] * 1.3, 1.4, 0.98, l.fog[3]], grade: [0.55, 1.2, 0.0, 0.55], cloud: 1, shadow: l.shadow * 0.3, wet: 1 };
    case 'snow':
      return { ...l, lit: mix3(l.lit, [0.98, 1.0, 1.06]), shade: mix3(l.shade, [1.16, 1.17, 1.18]), horizon: '#dde2e0', zenith: '#aab8bd', glow: '#eef0ea', fog: [l.fog[0] * 1.35, 1.4, 0.98, l.fog[3]], cloud: 0.4, shadow: l.shadow * 0.5, cover: [0.93, 0.95, 0.96, 1], wet: 0 };
    case 'sand':
      return { ...l, lit: mix3(l.lit, [1.02, 0.92, 0.7]), shade: mix3(l.shade, [1.05, 0.92, 0.72]), horizon: '#c9a868', zenith: '#a5864f', glow: '#e0bf7c', fog: [l.fog[0] * 1.6, 1.3, 0.97, l.fog[3]], lightTint: '#f0dcae', shadowTint: '#33291e', cloud: 0.3, shadow: l.shadow * 0.6, cover: [0.75, 0.6, 0.36, 0.8], wet: 0 };
    default:
      return l;
  }
}

/** `open` is whether the runner herself is out in it. */
export function applyLook(l: Look, open = false) {
  OUTSIDE.uCover.value.set(...(l.cover ?? [1, 1, 1, 0]));
  OUTSIDE.uWet.value = l.wet ?? 0;
  U.uCover.value.copy(OUTSIDE.uCover.value);
  if (!open) U.uCover.value.w = 0;
  U.uWet.value = open ? OUTSIDE.uWet.value : 0;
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
