import type { Section, Sfx } from '../audio/Sound';
import { clamp, easeOut, lerp, Rng, smooth } from '../core/math';
import { U } from '../render/uniforms';
import type { LookName } from '../world/looks';
import { BRINK, jamScenery, LOW_FROM } from '../world/jam';
import { type Stair, streetScenery, trainOutside, trainScenery } from '../world/scenery';
import { officeSide, stationSide, streetSide } from '../world/sideview';
import type { Game } from './Game';
import { cruise } from './days';
import { ROOF } from './kinds';
import { buildLevel, type Level, type LevelSpec, type Row } from './Level';
import type { Opening, View } from './Rig';
import { buildCourse, type SideSpec, sideSpeed } from './side';
import type { Placed, Stage } from '../world/Stage';

export type ZoneId = 'street' | 'bike' | 'bus' | 'station' | 'train' | 'office';

export interface Zone extends Omit<LevelSpec, 'script'> {
  id: ZoneId;
  glyph: string;
  word: string;
  /** As in "Day 3 ended on the bus." */
  place: string;
  look: LookName;
  music: Section;
  /** Multiplier on the day's cruising speed. From the side it is the page that sets it. */
  pace?: number;
  /** Open to the sky: gets the day's weather. */
  outdoors: boolean;
  /** Walls, and whatever hangs lowest over the way: signs, handrails, or the door between two carriages. */
  limitX: number;
  limitY: number;
  /** How far she can be off the floor before her hat touches the ceiling, where there is one. */
  headroom?: number;
  /** How far either side of the middle there are straps at the height of the lens, which had better not run into them. */
  straps?: number;
  /** Seen from behind, with three lanes: from where, and how the camera gets there. */
  view?: View;
  opening?: Opening;
  /** Seen from the side, with no lanes: what the course is made of. */
  side?: SideSpec;
  /** Stretches of that to leave empty, such as stairs. */
  clear?: readonly (readonly [number, number])[];
  script?: (day: number) => readonly Row[] | undefined;
  ground: (s: number) => number;
  /** What her feet sound like on it, if not like feet on a pavement. */
  tread?: Sfx;
  /** Metres past the end of it where there is nothing more to run on. */
  brink?: number;
  /** How far ahead and behind to draw. */
  ahead: number;
  /** Furnish the place. Returns what to animate each frame. */
  setup: (g: Game, rng: Rng, length: number) => (dt: number, s: number) => void;
}

const flat = () => 0;
const STAIR: Stair = { at: 48, run: 10, drop: 4.8 };

/** Where she comes by her bicycle: metres before the leg begins, and to the right of the middle of the road. */
export const MOUNT = { from: -6.5, x: 3.1 };

/** Curves the world a little so no two stretches feel the same. */
const wander = (s: number, a: number, b: number) => {
  U.uBend.value.x = Math.sin(s * 0.0085 + 0.6) * a;
  U.uBend.value.y = (Math.sin(s * 0.012) * 0.5 - 0.5) * b;
};

export const ZONES: Record<ZoneId, Zone> = {
  street: {
    id: 'street', glyph: '跑', word: 'Run', place: 'on the street', look: 'streetside', music: 'street', outdoors: true,
    kinds: [], spacing: 0, fill: 0, seconds: 14.5, lead: 24, tail: 38, limitX: 3.4, limitY: 9, ahead: 110, ground: flat,
    side: {
      hop: ['s_fence', 's_works', 's_bins', 'heap', 'cabbages', 'boxes'],
      duck: ['s_sign', 's_quilts', 's_scaffold'],
      ride: [['s_taxi'], ['s_sedan'], ['s_van']],
      convoy: ['s_taxi', 's_van', 's_bus'],
      oncoming: ['s_courier', 's_courier', 's_oncoming'],
      pieces: { hop: 3, duck: 3, hopduck: 1.6, duckhop: 1.6, double: 1, ride: 2.4, convoy: 2, oncoming: 1.8 },
      // each move once by itself, with time to look at it, and then again
      script: (day) => (day > 1 ? [] : ['hop', 'duck', 'hop', 'ride', 'duck', 'hop']),
    },
    setup(g, rng, len) {
      streetSide(g.stage, rng, len);
      // the one she was supposed to be on. It waits until she has nearly caught it, and at the end of it all she
      // throws herself after it: that is when it is nearest
      const TAIL = 5.9;
      const FROM = 15;
      const NEAR = 1.7;
      const leap = len - 8.4;
      const off = leap - 2 * (FROM - NEAR);
      const stop = off + FROM + TAIL;
      g.stage.place('shelter', stop + 4, -5.4, { y: 0.14, ry: Math.PI });
      const bus = g.stage.place('bus', stop, -2.3, {}, 'solid', true);
      g.vehicles = [bus];
      let going = false;
      return (dt, s) => {
        if (s < off) return;
        if (!going) g.audio.sfx('horn', 0.7, 0.62);
        going = true;
        if (s > leap && !g.gesture) g.lunge();
        // it gathers speed as she gets closer, whatever hers is
        const x = s - off;
        bus.s = stop + x ** 2 / (4 * (FROM - NEAR)) + 0.05 * Math.max(0, s - leap) ** 2;
        if (Math.random() < dt * 24) g.bits.smoke(-1.9, 0.35, -(bus.s - TAIL), 1, (g.player.speed * x) / (3.4 * (FROM - NEAR)));
      };
    },
  },

  bike: {
    id: 'bike', glyph: '追', word: 'Chase', place: 'on the bike', look: 'bike', music: 'bike', pace: 1.36, outdoors: true,
    kinds: ['fence', 'heap', 'cabbages', 'works', 'boom', 'pipe', 'washing', 'van', 'cart', 'trike', 'taxi', 'sedan', 'courier', 'oncoming', 'slowbus'],
    spacing: 2.3, seconds: 9.5, lead: 40, tail: 74, fill: 0.55, limitX: 3.4, limitY: 9, ahead: 200, ground: flat,
    view: { up: 2.9, back: 4.0, at: 0.9, ahead: 9, fov: 72, follow: 0.74 },
    opening: { turn: 2.82, off: 2.4, up: 0.55, over: 0.05, fov: 60, lean: 0.1, hold: 0.1, swing: 1.5, rise: 0.35 },
    // now there are lanes: one thing to go round, with time to look at it, and then another
    script: (day) => (day > 1 ? undefined : [[0.3, null, 'trike', null, 2], [2.1, null, null, 'van', 1]]),
    setup(g, rng, len) {
      streetScenery(g.stage, rng, len, { bare: [MOUNT.from - 7, MOUNT.from + 5] });
      // hers stood at the near end of these. They go from the road right up to the wall, and nobody has ever got one out without the rest noticing
      g.parked = Array.from({ length: 7 }, (_, i) =>
        g.stage.place(`bike_${'abc'[(i * 2 + 1) % 3]}`, MOUNT.from + 0.12 * Math.sin(i * 2.4), MOUNT.x + 0.52 + i * 0.52, { y: i ? 0.14 : 0, ry: 0.07 * Math.sin(i * 3.7), rz: -0.11 }, 'solid', true));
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
    id: 'bus', glyph: '堵', word: 'Gridlock', place: 'on top of a bus', look: 'roofs', music: 'bus', outdoors: true,
    kinds: ['r_gap', 'r_aircon', 'r_luggage', 'r_hatch', 'r_light', 'r_sign', 'r_limit', 'r_laundry', 'r_banner', 'r_goods', 'r_water', 'r_folk', 'r_car', 'r_hole'],
    spacing: 2.75, seconds: 7.5, lead: 22, tail: 18, fill: 0.7, leaps: 0.2, low: LOW_FROM, limitX: 3.4, limitY: 9, ahead: 170, ground: flat, tread: 'tin', brink: BRINK,
    view: { up: 4, back: 4.4, at: 0.7, ahead: 8, fov: 72, follow: 0.74 },
    opening: { turn: 2.82, off: 2.4, up: 0.75, over: 0.05, fov: 60, lean: -0.1, hold: 0.1, swing: 1.4, rise: 0.35 },
    // from one roof to the next, under what hangs over them, and then there isn't one: everything she needs to know about it
    script: (day) => [[0.3, 'r_gap', 'r_gap', 'r_gap', 1], ...(day > 1 ? [] : ([[2.1, null, 'r_limit', null, 1], [2.0, null, 'r_hole', null, 2]] as const))],
    setup(g, rng, len) {
      const { out, waiting, flocks, lines, riders, pipes } = jamScenery(g.stage, rng, len, this.spacing, g.level.obstacles, this.ahead);
      g.vehicles = out;
      g.waiting = waiting;
      let next = 0.6;
      let puff = 0;
      const go = (q: Placed, way: number) => {
        for (let i = 0; i < 2; i++) g.bits.fumes(q.x - way * 0.5, q.y + 0.35, -q.s + way * 2.5);
      };
      return (dt, s) => {
        for (const l of lines) l.update(dt, s, 70, go);
        for (const r of riders) for (const q of r.props) q.s += r.v * dt;
        // all of it has its engine running
        for (puff -= dt; puff < 0; puff += 0.07) {
          const near = pipes.filter((q) => q.s > s + 4 && q.s < s + 42);
          const q = near[Math.floor(Math.random() * near.length)];
          if (q) g.bits.fumes(q.x, -ROOF + 0.35, -q.s, q.big);
        }
        wander(s + 120, 0.0003, 0);
        waiting.update(dt);
        for (const f of flocks) {
          // the faster she comes, the sooner they think better of it
          if (f.s - s < 5 + g.player.speed * 0.5 && f.s > s - 2 && f.scare(g.player.x)) g.audio.sfx('flap', 0.8, 0.9 + Math.random() * 0.25);
          f.update(dt);
        }
        // and nobody thinks that this is their own doing
        next -= dt;
        if (next > 0) return;
        next = 0.3 + Math.random() * 1.6;
        g.audio.sfx('horn', 0.12 + 0.22 * Math.random(), 0.6 + Math.random() * 0.9);
      };
    },
  },

  station: {
    id: 'station', glyph: '赶', word: 'Hurry', place: 'in the station', look: 'stationside', music: 'station', outdoors: false,
    kinds: [], spacing: 0, fill: 0, seconds: 11.5, lead: 9, tail: 30, limitX: 3.6, limitY: 2.34, ahead: 110,
    clear: [[STAIR.at - 3, STAIR.at + STAIR.run + 4]],
    side: {
      hop: ['s_belt', 's_wet', 's_cases'],
      duck: ['s_lowsign'],
      ride: [['s_bench'], ['s_kiosk']],
      convoy: ['s_bench', 's_kiosk'],
      pieces: { hop: 3, duck: 3, hopduck: 1.8, duckhop: 1.8, double: 1.2, ride: 2.4, convoy: 1.6, islands: 1.2 },
      script: () => ['gates'],
    },
    ground: (s) => -STAIR.drop * clamp((s - STAIR.at) / STAIR.run),
    setup(g, rng, len) {
      stationSide(g.stage, rng, len, STAIR, g.level.obstacles[0]?.s ?? 20);
      // it comes in right behind her, overtakes her, and stops where she will be
      const cars = (g.vehicles = Array.from({ length: 7 }, (_, i) => g.stage.place('traincar', i * 19.4, -3.2, { y: -STAIR.drop }, 'solid', true)));
      const from = STAIR.at + STAIR.run + 6;
      let roared = false;
      return (_dt, s) => {
        const p = clamp((s - from) / (len - 6 - from));
        const tail = lerp(from - 170, len - 62, easeOut(p, 2.1));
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
    spacing: 1.55, seconds: 10.5, lead: 17, tail: 12, fill: 0.92, pack: true, limitX: 2.15, limitY: 2.0, headroom: 0.66, straps: 0.78, ahead: 74, ground: flat,
    view: { up: 1.92, back: 3.0, at: 1.0, ahead: 7, fov: 80, follow: 0.78 },
    opening: { turn: -2.86, off: 0.78, up: 1.25, over: 0.11, fov: 46, lean: 0.1, hold: 0.1, swing: 1.3, rise: 0.6 },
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
    id: 'office', glyph: '卷', word: 'Grind', place: 'in the office', look: 'officeside', music: 'office', outdoors: false,
    kinds: [], spacing: 0, fill: 0, seconds: 11.5, lead: 18, tail: 20, limitX: 3.4, limitY: 2.6, ahead: 110, ground: flat,
    side: {
      hop: ['s_files', 's_copier'],
      duck: ['s_slogan'],
      ride: [['s_desks'], ['s_desks', 's_desks'], ['s_desks', 's_cabinet'], ['s_cabinet', 's_cabinet'], ['s_desks', 's_desks', 's_desks']],
      oncoming: ['s_chair'],
      pieces: { hop: 2, duck: 2.4, hopduck: 1.4, duckhop: 1.4, double: 0.8, ride: 3, islands: 2.4, under: 2, oncoming: 1.4 },
    },
    setup(g, rng, len) {
      officeSide(g.stage, rng, len);
      let next = 0.5;
      let t = 0;
      return (dt, s) => {
        t += dt;
        if (t > next) {
          next = t + 0.35 + Math.random() * 0.7;
          g.bits.sheets(-2.6, 1.1, -(s + 5 + Math.random() * 12), 5, 2.1, 6);
        }
      };
    },
  },
};

/** How fast she goes there, in metres a second. Side-on that depends on the shape of the page as well. */
export const speedOf = (z: Zone, day: number, aspect: number) => (z.side ? sideSpeed(day, aspect) : cruise(day) * (z.pace ?? 1));

export const layOut = (z: Zone, stage: Pick<Stage, 'place'>, rng: Rng, speed: number, day: number): Level =>
  z.side ? buildCourse({ ...z, side: z.side }, stage, rng, speed, day, z.ground) : buildLevel({ ...z, script: z.script?.(day) }, stage, rng, speed, day, z.ground);

/** The running order of a day. */
export const ORDER: readonly ZoneId[] = ['street', 'bike', 'bus', 'station', 'train', 'office'];

export { Rng };
