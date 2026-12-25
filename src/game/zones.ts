import type { Section } from '../audio/Sound';
import { clamp, easeOut, lerp, Rng, smooth } from '../core/math';
import { U } from '../render/uniforms';
import type { LookName } from '../world/looks';
import { busOutside, busScenery, officeScenery, passingTrain, type Stair, stationScenery, streetScenery, trainOutside, trainScenery } from '../world/scenery';
import type { Game } from './Game';
import type { LevelSpec, Row } from './Level';
import { angle, type Angle } from './Rig';

export type ZoneId = 'street' | 'bike' | 'bus' | 'station' | 'train' | 'office';

export interface Zone extends Omit<LevelSpec, 'script'> {
  id: ZoneId;
  glyph: string;
  word: string;
  /** As in "Day 3 ended on the bus." */
  place: string;
  look: LookName;
  music: Section;
  /** Multiplier on the day's cruising speed. */
  pace: number;
  /** Open to the sky: gets the day's weather. */
  outdoors: boolean;
  /** Walls, and whatever hangs lowest over the way: signs, or the door between two carriages. */
  limitX: number;
  limitY: number;
  /** How far either side of the middle there are straps at the height of the lens, which had better not run into them. */
  straps?: number;
  /** Nothing hangs from above, so on the first days the camera can stand higher and see more of the road. */
  airy?: boolean;
  angles: Angle[];
  script?: (day: number) => readonly Row[] | undefined;
  ground: (s: number) => number;
  /** How far ahead and behind to draw. */
  ahead: number;
  /** Furnish the place. Returns what to animate each frame. */
  setup: (g: Game, rng: Rng, length: number) => (dt: number, s: number) => void;
}

const flat = () => 0;
const STAIR: Stair = { at: 48, run: 10, drop: 4.8 };

const LOW = angle({ x: 1.0, y: 0.8, z: 2.75, lx: -0.15, ly: 1.3, lz: 9, fov: 86 });
const HIGH = angle({ x: 0, y: 4.5, z: 4.7, ly: 0.2, lz: 8, fov: 68 });
const LEAN_L = angle({ x: -1.15, y: 1.55, z: 2.7, lx: 0.25, lz: 9, fov: 82, roll: 0.13 });
const LEAN_R = angle({ x: 1.2, y: 1.55, z: 2.7, lx: -0.25, lz: 9, fov: 82, roll: -0.13 });

/** Curves the world a little so no two stretches feel the same. */
const wander = (s: number, a: number, b: number) => {
  U.uBend.value.x = Math.sin(s * 0.0085 + 0.6) * a;
  U.uBend.value.y = (Math.sin(s * 0.012) * 0.5 - 0.5) * b;
};

export const ZONES: Record<ZoneId, Zone> = {
  street: {
    id: 'street', glyph: '跑', word: 'Run', place: 'on the street', look: 'street', music: 'street', pace: 1, outdoors: true,
    kinds: ['fence', 'heap', 'cabbages', 'works', 'boxes', 'pipe', 'boom', 'washing', 'van', 'cart', 'trike', 'bus', 'taxi', 'sedan', 'courier', 'oncoming', 'slowbus'],
    spacing: 2.3, seconds: 13.5, lead: 30, tail: 58, fill: 0.62, limitX: 3.4, limitY: 9, airy: true, ahead: 185, ground: flat,
    angles: [angle(), LOW, angle(), LEAN_L, HIGH, LEAN_R],
    script: (day) =>
      day > 1
        ? undefined
        : [
            // every move once by itself, with time to look at it, and then all of them again
            [0.4, null, 'trike', null, 2],
            [2.1, 'fence', 'fence', 'fence', 2],
            [2.1, 'pipe', 'pipe', 'pipe', 2],
            [1.9, null, null, 'van', 1],
            [1.7, 'heap', 'fence', 'cabbages', 1],
            [1.7, 'washing', 'washing', 'washing', 1],
          ],
    setup(g, rng, len) {
      streetScenery(g.stage, rng, len);
      // the one she was supposed to be on
      const stop = len - 12;
      g.stage.place('shelter', stop - 3, 5.2);
      const bus = g.stage.place('bus', stop, 2.3, {}, 'solid', true);
      g.vehicles = [bus];
      let v = 0;
      let called = false;
      return (dt, s) => {
        wander(s, 0.00035, 0.00022);
        if (s > len - 62) {
          if (!called) {
            called = true;
            g.audio.sfx('horn', 0.7, 0.62);
          }
          v = Math.min(34, v + dt * 17);
          bus.s += v * dt;
          if (Math.random() < dt * 24) g.bits.smoke(1.6, 0.35, -(bus.s - 5.9), 1, v * 0.6);
        }
      };
    },
  },

  bike: {
    id: 'bike', glyph: '追', word: 'Chase', place: 'on the bike', look: 'bike', music: 'bike', pace: 1.36, outdoors: true,
    kinds: ['fence', 'heap', 'cabbages', 'works', 'boom', 'pipe', 'washing', 'van', 'cart', 'trike', 'taxi', 'sedan', 'courier', 'oncoming', 'slowbus'],
    spacing: 2.3, seconds: 9.5, lead: 40, tail: 74, fill: 0.55, limitX: 3.4, limitY: 9, airy: true, ahead: 200, ground: flat,
    angles: [angle({ y: 1.75, z: 3.9, fov: 78 }), angle({ x: 0.95, y: 0.62, z: 3.2, ly: 1.2, lz: 10, fov: 88 }), HIGH, LEAN_R, angle({ y: 1.75, z: 3.9, fov: 78 }), LEAN_L],
    setup(g, rng, len) {
      streetScenery(g.stage, rng, len);
      const bus = g.stage.place('bus', 90, 2.3, {}, 'solid', true);
      g.vehicles = [bus];
      return (dt, s) => {
        wander(s + 300, 0.00042, 0.00025);
        const close = smooth(len - 74, len - 4, s);
        bus.s = s + lerp(88, 9.5, close);
        if (close > 0 && Math.random() < dt * 30) g.bits.smoke(1.6, 0.35, -(bus.s - 5.9), 1, 20);
      };
    },
  },

  bus: {
    id: 'bus', glyph: '挤', word: 'Squeeze', place: 'on the bus', look: 'bus', music: 'bus', pace: 0.74, outdoors: true,
    kinds: ['crowd2', 'crowd3', 'bags', 'nap', 'carpet', 'walker'],
    spacing: 1.45, seconds: 7.5, lead: 17, tail: 12, fill: 0.85, pack: true, limitX: 2.0, limitY: 2.06, straps: 0.85, ahead: 78, ground: flat,
    angles: [angle({ x: 0.1, y: 1.78, z: 2.9, ly: 1.05, fov: 78 }), angle({ x: 0.7, y: 0.72, z: 2.5, lx: -0.1, ly: 1.2, fov: 88 }), angle({ x: -0.8, y: 1.5, z: 2.4, lx: 0.2, ly: 1.1, fov: 86, roll: 0.13 }), angle({ x: 0.8, y: 1.5, z: 2.4, lx: -0.2, ly: 1.1, fov: 86, roll: -0.13 })],
    setup(g, rng, len) {
      busScenery(g.stage, rng, len);
      g.outside.clear();
      busOutside(g.outside, rng, 260);
      g.outside.build();
      let out = 0;
      let t = 0;
      return (dt, s) => {
        t += dt;
        const brake = smooth(len - 26, len - 6, s);
        out += (g.player.speed + lerp(15, 2, brake)) * dt;
        g.showOutside(out % 250, s, -0.92);
        U.uSway.value.set(Math.sin(t * 1.9) * 0.1 + Math.sin(t * 5.3) * 0.03, -brake * 0.24 - Math.max(0, Math.sin(t * 0.9)) * 0.05, 0.014);
        U.uBend.value.x = Math.sin(t * 0.8) * 0.0011;
        U.uBend.value.y = 0;
      };
    },
  },

  station: {
    id: 'station', glyph: '赶', word: 'Hurry', place: 'in the station', look: 'station', music: 'station', pace: 0.98, outdoors: false,
    kinds: ['belt', 'wetfloor', 'suitcases', 'lowsign', 'pillar', 'vending', 'trolley', 'queue', 'walker'],
    spacing: 2.1, seconds: 10.5, lead: 14, tail: 26, fill: 0.62, limitX: 3.6, limitY: 2.34, ahead: 115,
    clear: [[STAIR.at - 7, STAIR.at + STAIR.run + 5]],
    ground: (s) => -STAIR.drop * clamp((s - STAIR.at) / STAIR.run),
    angles: [angle({ y: 1.95, z: 3.2 }), LOW, LEAN_R, angle({ x: 0, y: 2.95, z: 3.9, ly: 0.5, lz: 7, fov: 74 }), LEAN_L],
    script: () => [[0.35, 'gate', 'gate', 'gate', 1]],
    setup(g, rng, len) {
      stationScenery(g.stage, rng, len, STAIR);
      const cars = (g.vehicles = passingTrain(g.stage, 9, -STAIR.drop));
      let roared = false;
      return (_dt, s) => {
        U.uBend.value.x = U.uBend.value.y = 0;
        const p = clamp((s / len - 0.27) / 0.62);
        const tail = lerp(0.27 * len - 195, len - 84, easeOut(p, 2.1));
        cars.forEach((c, i) => (c.s = tail + i * 19.4));
        if (p > 0 && !roared) {
          roared = true;
          g.audio.sfx('train', 1);
          g.juice.shake(0.35);
        }
      };
    },
  },

  train: {
    id: 'train', glyph: '熬', word: 'Endure', place: 'on the metro', look: 'train', music: 'train', pace: 0.8, outdoors: true,
    kinds: ['crowd2', 'crowd3', 'crowd3', 'bags', 'nap', 'carpet', 'walker'],
    spacing: 1.55, seconds: 10.5, lead: 17, tail: 12, fill: 0.92, pack: true, limitX: 2.15, limitY: 2.0, straps: 0.78, ahead: 74, ground: flat,
    angles: [angle({ x: 0.1, y: 1.85, z: 2.95, ly: 1.05, fov: 80 }), angle({ x: -0.85, y: 0.78, z: 2.5, lx: 0.1, ly: 1.2, fov: 90 }), angle({ x: 0.9, y: 1.6, z: 2.4, lx: -0.2, ly: 1.1, fov: 86, roll: -0.15 }), angle({ x: 0, y: 2.12, z: 3.3, ly: 0.75, lz: 6, fov: 82 }), angle({ x: -0.9, y: 1.6, z: 2.4, lx: 0.2, ly: 1.1, fov: 86, roll: 0.15 })],
    setup(g, rng, len) {
      trainScenery(g.stage, rng, len);
      g.outside.clear();
      trainOutside(g.outside, rng, 420);
      g.outside.build();
      let out = 0;
      let t = 0;
      let lurch = 0;
      let next = 2.2;
      let kick = 0;
      return (dt, s) => {
        t += dt;
        out += (g.player.speed + 24) * dt;
        g.showOutside(out % 420, s);
        // every so often the driver remembers the brakes, and the whole carriage leans
        if (t > next) {
          next = t + 1.9 + Math.random() * 1.8;
          kick = Math.random() < 0.5 ? -1 : 1;
          g.juice.shake(0.22);
          g.audio.sfx('pulse', 0.7);
        }
        kick *= Math.exp(-2.6 * dt);
        lurch += (kick - lurch) * Math.min(1, dt * 9);
        U.uSway.value.set(lurch * 0.34 + Math.sin(t * 2.2) * 0.05, Math.sin(t * 1.3) * 0.06, 0.012);
        U.uBend.value.x = Math.sin(t * 0.62 + 1) * 0.0014;
        U.uBend.value.y = 0;
      };
    },
  },

  office: {
    id: 'office', glyph: '卷', word: 'Grind', place: 'in the office', look: 'office', music: 'office', pace: 0.94, outdoors: false,
    kinds: ['chair', 'files', 'desk', 'banner', 'copier', 'cooler', 'partition', 'meeting', 'walker'],
    spacing: 1.95, seconds: 10.5, lead: 18, tail: 20, fill: 0.68, limitX: 3.4, limitY: 2.6, airy: true, ahead: 100, ground: flat,
    angles: [angle({ y: 1.95, z: 3.1 }), LOW, LEAN_L, angle({ x: 0, y: 2.55, z: 3.7, ly: 0.5, lz: 7, fov: 76 }), LEAN_R],
    setup(g, rng, len) {
      officeScenery(g.stage, rng, len);
      let next = 0.5;
      let t = 0;
      return (dt, s) => {
        U.uBend.value.x = U.uBend.value.y = 0;
        t += dt;
        if (t > next) {
          next = t + 0.35 + Math.random() * 0.7;
          const side = Math.random() < 0.5 ? -1 : 1;
          g.bits.sheets(side * 3.4, 1.1, -(s + 9 + Math.random() * 12), 5, 2.1, 6);
        }
      };
    },
  },
};

/** The running order of a day. */
export const ORDER: readonly ZoneId[] = ['street', 'bike', 'bus', 'station', 'train', 'office'];

export { Rng };
