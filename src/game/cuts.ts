import * as THREE from 'three';
import { BEAT } from '../audio/score';
import { Hand } from '../actors/Hand';
import { clamp, easeIn, easeInOut, easeOut, lerp, Rng, smooth, TAU } from '../core/math';
import { CAST_LAYER, FX } from '../render/Pipeline';
import { U } from '../render/uniforms';
import { ACROSS, BRINK, HATCH } from '../world/jam';
import { SITTING, TITLE, titleScenery } from '../world/scenery';
import { Evening } from './evening';
import type { Script } from './Game';
import { OPEN } from './kinds';
import { airTimeAt } from './Player';
import { layout } from './side';
import { Stagecraft, V } from './stagecraft';
import { MOUNT, type ZoneId } from './zones';

/** Which side of her a leg begins with nothing on, for its name. */
export const BESIDE: Record<ZoneId, 'left' | 'right'> = { street: 'right', bike: 'right', bus: 'left', station: 'right', train: 'right', office: 'right' };

/** Seconds it takes her to get a bicycle out from among the others and herself on to it, and when it begins to roll. The same as in tools/blender/runner.py. */
const MOUNTING = 3 * BEAT;
const PULL = 0.12;
/** What it is doing by then: how far its front is off the ground, and how far it leans over to her side, in radians. */
const reared = (t: number): [number, number] => [
  0.62 * Math.sin(Math.PI * smooth(0, 0.36, t)) ** 1.2,
  0.5 * (1 - smooth(0, 0.22, t)) - 0.1 * Math.sin(Math.PI * smooth(0.22, 0.74, t)) + 0.07 * Math.sin(Math.PI * smooth(0.7, 0.978, t)),
];

/** What the street has to say about it: after how many seconds, how loud and how high. */
const HONKS = [[0.42, 0.3, 0.82], [0.56, 0.2, 1.24], [0.78, 0.34, 0.94]] as const;
/** How she holds her card, as her hand sees it. */
const HELD = new THREE.Matrix4().makeTranslation(0, 0.15, 0);

/** What happens between one leg and the next, each a little film of a few seconds at the most. Any key skips. */
export class Cuts extends Stagecraft {
  private eye = V();
  /** What comes after the time clock, on the same floor. */
  readonly evening = new Evening(this.g, this.set, this.solid);

  // ---------------------------------------------------------------- title

  *title(): Script {
    const g = this.g;
    this.stage('title', 175);
    g.state = 'title';
    g.stage.clear();
    const cars = titleScenery(g.stage, new Rng(3));
    g.stage.build();
    g.stage.root.visible = true;
    const wide = this.prop('title', 0.99);
    const tall = this.prop('title_tall', 0.99);
    // never seen: these only keep the low sun off the street and the first row's lower floors
    for (let i = -2; i <= 2; i++) {
      const m = this.prop('slab');
      m.position.set(i * 50 - 9, 0, -(TITLE.first - TITLE.step - 9));
      m.layers.set(CAST_LAYER);
    }
    g.hud.title(true, g.best);
    g.audio.section('title');
    const eye = 76;
    const back = TITLE.first + TITLE.step * TITLE.letters - TITLE.step / 2;
    let t = 0;
    for (;;) {
      const dt = yield;
      t += dt;
      const sway = Math.sin(t * 0.21);
      // held upright, a phone gets it on two lines
      const page = g.rig.aspect;
      const { upright } = g.rig;
      wide.visible = !upright;
      tall.visible = upright;
      const [title, w, h, feet] = upright ? [tall, 19.55, 19.4, 19] : [wide, 39.05, 11, 9];
      // Half of what the lens takes in from top to bottom, a metre away. On a very wide page it is a longer lens,
      // or the picture would run past both ends of the city.
      const half = Math.min(0.384, 0.806 / page);
      const far = back + 40;
      const below = (y: number) => Math.atan((eye - y) / far);
      // It stands behind the third row with its feet lost in the roofs, and clear of the words. How much room they leave
      // depends on the page, and on a phone that depends on the browser's own bars: so the camera tilts until it fits.
      const from = Math.max(0.055, g.hud.notch);
      const to = Math.min(upright ? from + Math.min(0.53, 0.86 * page) : 0.52, g.hud.words - 0.03);
      const tilt = below(feet) + Math.atan((1 - 2 * to) * half);
      const top = eye + far * Math.tan(Math.atan((1 - 2 * from) * half) - tilt);
      const across = 2 * half * page * (far * Math.cos(tilt) + (eye - (feet + top) / 2) * Math.sin(tilt));
      const size = Math.min(upright ? 9 : 4.9, (across * 0.87) / w, (top - feet) / h);
      title.scale.set(size, size * (upright ? 1 : 1.17), size);
      title.position.set(-0.275 * size, feet, -back);
      // (a tall screen usually gets a wider lens; not here)
      const lens = (Math.atan(half) * 360) / Math.PI - clamp((1 - page) / 0.55) * 22;
      this.cam(dt, sway * 9, eye + Math.sin(t * 0.31) * 1.6, 40, sway * 2, eye - far * Math.tan(tilt), -back, lens, sway * 0.012);
      g.drift.set(0, 0, 0);
      g.aim(0, 0, -150);
      for (const car of cars) {
        const way = car.ry < 0 ? 1 : -1;
        car.x += way * dt * (car.track.name === 'bus' ? 6 : 8.5);
        if (car.x * way > 126) car.x -= way * 252;
      }
      g.stage.update(60, 160, 480, 260);
    }
  }

  // ---------------------------------------------------------------- morning: alarm, face, stairs, door

  *morning(): Script {
    const g = this.g;
    g.hud.title(false, g.best);
    const quick = g.day > 1;
    yield* this.alarm(quick ? 0.62 : 0.95);
    // three bars from the slam of the clock to the first stride, every cut on the beat: she jumps in the second and lands on the third
    this.over = 0;
    if (!g.skip) {
      g.audio.section('rush', Math.min(6, g.day - 1), quick ? 8 : 0);
      yield* this.face(quick ? 1 : 2, quick ? 1 : 1.5);
    }
    if (!g.skip) yield* this.stairwell((quick ? 6 : 6.5) * BEAT, 5);
    if (!g.skip) yield* this.door(2 * BEAT);
    this.strike();
    g.hero.root.visible = g.hero.scarf.mesh.visible = true;
    g.hero.root.rotation.set(0, 0, 0);
  }

  private *alarm(ring: number): Script {
    const g = this.g;
    this.stage('bedroom', 1.1);
    g.audio.section('wake');
    this.prop('nightstand', 0.2);
    const clock = new THREE.Group();
    this.set.add(clock);
    this.prop('alarm_body', 0.2, 0, clock);
    const bells = this.prop('alarm_bells', 0.2, 0, clock);
    const hammer = this.prop('alarm_hammer', 0.2, 0, clock);
    hammer.position.set(0, 0.222, 0);
    const hands = (['hand_hour', 'hand_min', 'hand_sec'] as const).map((n, i) => {
      const h = this.prop(n, 0.2, 0, clock);
      h.position.set(0, 0.12, 0.056 + i * 0.002);
      return h;
    });
    // 8:59 and thirty seconds
    hands[0]!.rotation.z = (-TAU * 8.99) / 12;
    hands[1]!.rotation.z = (-TAU * 59.5) / 60;
    const arm = this.arm();
    const from = V(0.62, 0.62, 0.34);
    const hit = V(0.02, 0.205, 0.0);
    arm.root.visible = false;
    g.hud.clock(g.left, false);
    g.hud.slam('起', 'Up', 'left', 0.55);
    g.sfx('bell', 1);
    g.aim(0, 0, 0);
    let t = 0;
    const end = ring + 0.17;
    while (t < end && !g.skip) {
      const dt = yield;
      t += dt;
      hands[2]!.rotation.z = (-TAU * (28 + Math.floor(t * 4))) / 60;
      const buzz = t < ring ? 1 : 0;
      const j = Math.floor(t * 34);
      clock.position.set(Math.sin(j * 2.3) * 0.006 * buzz, Math.abs(Math.sin(j * 3.1)) * 0.007 * buzz, 0);
      clock.rotation.z = Math.sin(j * 1.9) * 0.06 * buzz;
      bells.position.x = Math.sin(j * 4.1) * 0.003 * buzz;
      hammer.rotation.z = Math.sin(t * 95) * 0.75 * buzz;
      if (buzz) g.juice.trauma = 0.62;
      const push = easeIn(t / end, 2);
      this.cam(dt, 0.05 - push * 0.03, 0.17 + 0.02 * push, lerp(0.56, 0.36, push), 0, 0.13, 0, 46, Math.sin(j * 1.3) * 0.02 * buzz + 0.05);
      const k = clamp((t - ring + 0.075) / 0.075);
      if (k > 0) {
        arm.root.visible = true;
        arm.reach(from, from.clone().lerp(hit, easeIn(k, 2)), 1.35);
        if (k >= 1 && clock.scale.y === 1) {
          clock.scale.set(1.16, 0.66, 1.16);
          g.sfx('slam');
          g.juice.shake(1);
          g.juice.burst(0.9, 5);
        }
      }
    }
  }

  /** Her teeth, a beat for each side. Then the hat comes down, and there she is. */
  private *face(sides: number, calm: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('bathroom', 1.6);
    this.cast('idle', 0, 0, 0, Math.PI);
    const m = V();
    let t = this.over;
    for (let n = 0; n <= sides && !g.skip; n++) {
      const brushing = n < sides;
      const s = n % 2 ? -1 : 1;
      const dur = (brushing ? 1 : calm) * BEAT;
      const drop = 0.1;
      let landed = false;
      g.fresh = true;
      g.sfx('cut');
      if (brushing) {
        g.sfx('brush');
        g.juice.burst(0.7, 5);
      }
      while (t < dur && !g.skip) {
        const dt = yield;
        t += dt;
        // drawn at 24 pictures a second, like the rest of her
        const q = Math.floor(t * 24) / 24;
        const k = clamp(t / dur);
        h.root.position.y = brushing && !g.juice.calm ? Math.sin(Math.floor(t * 40) * 2.1) * 0.003 : 0;
        h.update(dt, V(0, 0, -1));
        h.head.parent!.quaternion.identity();
        if (brushing) {
          const stroke = Math.sin((q / BEAT) * 2 * TAU);
          h.face('brush', easeOut(clamp(q / 0.09), 2) * (0.9 + 0.12 * stroke), s);
          h.hat(Infinity);
          h.head.rotation.set(0.03 * stroke, 0, 0.05 * stroke * s);
        } else {
          const since = q - drop;
          const settle = since > 0 ? Math.exp(-since * 13) * Math.cos(since * 30) : 0;
          h.face('plain');
          h.hat(0.3 * (1 - easeIn(clamp(q / drop), 1.6)), 1 - 0.2 * settle);
          h.head.rotation.set(since > 0 ? -0.2 * Math.exp(-since * 9) : 0, 0, 0);
          if (since > 0 && !landed) {
            landed = true;
            g.sfx('land', 0.7, 1.3);
            g.juice.shake(0.35);
          }
        }
        h.root.updateMatrixWorld(true);
        h.head.getWorldPosition(m);
        if (brushing) {
          const d = lerp(0.4, 0.3, easeOut(k, 3)) + 0.05 * this.raised;
          const turn = 0.45 * s;
          this.cam(dt, m.x - Math.sin(turn) * d, m.y + 0.02, m.z + Math.cos(turn) * d, m.x - 0.035 * s, m.y + 0.074 + 0.02 * this.raised, m.z + 0.02, 39, (0.36 + 0.05 * (1 - k)) * s, 0.05);
        } else {
          // wide enough to see it coming, and then all the way in
          const e = easeInOut(clamp((t - 0.06) / 0.24));
          this.cam(dt, m.x, m.y + 0.07, m.z + lerp(0.95, 0.6, e) - 0.04 * k, m.x, m.y + lerp(0.165, 0.105, e), m.z, 32, 0.06 * (1 - e), 0.05);
        }
        g.drift.set(0, 0, brushing ? -6 * (1 - k) : 0);
      }
      t -= dur;
    }
    this.over = t;
  }

  /**
   * The quick way down: over the rail on one hand, and down the middle of the stairs.
   * She stays where she is and the building goes up past her. She lands two beats before the end.
   */
  private *stairwell(dur: number, floors: number): Script {
    const g = this.g;
    const h = g.hero;
    const calm = g.juice.calm;
    this.stage('stairwell', 7);
    FX.shutter = 1 / 44;
    const H = 2.8;
    const well = new THREE.Group();
    this.set.add(well);
    for (let i = 0; i < floors + 2; i++) {
      const seed = (i * 0.37 + 0.12) % 1;
      const glass = this.prop('stairglass', seed, 0, well);
      // the sun comes in through this one
      glass.layers.disable(CAST_LAYER);
      for (const m of [glass, this.prop('stairwell', seed, 0, well), this.prop(`stairjunk_${'abc'[(floors - i + 3) % 3]}`, seed, 0, well)]) m.position.y = H * i;
    }
    this.prop('stairfoot', 0.31, 0, well);
    const cracks = this.prop('cracks', 0.31, 0, well);
    cracks.visible = false;

    const land = dur - 2 * BEAT;
    /** When her hand leaves the rail, as a part of the time she has to get down. */
    const GO = 0.2;
    const SLIP = 3.6;
    /** How far above the landing she started from. */
    const height = (k: number) => {
      if (k < GO) return 0.4 - 0.45 * Math.pow(k / GO, 1.6);
      const u = (k - GO) / (1 - GO);
      return -0.05 - SLIP * (k - GO) - (H * floors - 0.05 - SLIP * (1 - GO)) * u * u;
    };
    const up = V();
    this.cast('drop', 0, 0, 0);
    h.rate = 0;
    g.sfx('bump', 0.6, 1.3);
    g.sfx('jump', 0.8, 0.85);
    // the scarf has been in the air a moment already
    h.root.rotation.y = Math.PI;
    for (let i = 0; i < 24; i++) h.update(1 / 60, V(0, 3, -7));
    let t = this.over;
    let last = height(clamp(t / land));
    let floor = floors - 1;
    let falling = false;
    let landed = 0;
    let white = false;
    let off = false;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = clamp(t / land);
      const y = height(k);
      const speed = dt > 0 ? (last - y) / dt : 0;
      last = y;
      well.position.y = -(H * floors + y);
      // she turns half round on the way down, and the page turns with her, only not quite together
      const turn = Math.PI * (1 - smooth(0.08, 0.95, k));
      const page = calm ? 0 : turn + 0.95 * (1 - easeOut(clamp(k / 0.6), 2)) - 0.4 * Math.sin(Math.PI * clamp((k - 0.3) / 0.7));
      let z = -1.38 * (1 - easeInOut(clamp((k - 0.02) / 0.55)));
      // close enough for her hand to brush the lens as it lets go; then she drops away, and the camera after her
      let above = 2.95 - 0.3 * Math.sin(Math.PI * clamp(k / 0.44)) + 1.35 * Math.sin(Math.PI * clamp((k - 0.24) / 0.86));
      if (k > GO && !falling) {
        falling = true;
        g.sfx('fall', 1, 1.2 / (land * (1 - GO)));
      }
      if (!landed) {
        h.seek(k);
        // every landing she drops past
        if (y < -H * (floors - floor) + 1 && floor > 0) {
          g.sfx('lane', 0.5 + 0.1 * (floors - floor), 0.62 + 0.1 * (floors - floor));
          floor--;
        }
        h.smear.value.set(0, Math.min(0.3, speed * 0.012), 0);
        if (k >= 1) {
          landed = t;
          h.play('crouch', 60, true);
          h.smear.value.set(0, 0, 0);
          cracks.visible = true;
          white = !calm;
          g.look(white ? 'impact' : 'hallway');
          g.sfx('thump');
          g.juice.shake(1);
          g.juice.burst(0.72, 6);
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * TAU;
            g.bits.dust(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45, 1, 1.6, -Math.sin(a) * 7, Math.cos(a) * 4.5);
          }
        }
      }
      if (landed) {
        const since = t - land;
        if (white && since > 0.09) {
          white = false;
          g.look('hallway');
        }
        h.seek(Math.max(0.1, since / (2 * BEAT)));
        // and out through the front, before the stairs have noticed
        const run = clamp((since - 1.2 * BEAT) / (0.8 * BEAT));
        z = -3 * run * run;
        above = lerp(3.1, 2.05 + 0.35 * this.raised, easeOut(clamp(since / 0.12), 3)) + 0.15 * since;
        h.smear.value.set(0, 0, 0.7 * run);
        if (run > 0 && !off) {
          off = true;
          g.sfx('jump', 0.9, 1.1);
          g.sfx('step', 1);
          g.bits.dust(0, 0, 0.35, 8, 1.6, -7);
        }
      }
      h.root.position.set(-0.15 * (z / -1.38) * (landed ? 0 : 1), 0, z);
      h.root.rotation.y = turn;
      // it streams up and out behind her, clear of her hat
      if (landed) this.eye.set(0, 0, 10 * clamp((t - landed) * 3));
      else this.eye.set(Math.sin(turn + 0.5 * Math.sin(t * 9)) * 7, 3 + Math.min(14, speed), Math.cos(turn + 0.5 * Math.sin(t * 9)) * 7);
      h.update(dt, this.eye);
      up.set(-Math.sin(page), 0, -Math.cos(page));
      // once she is the right way up, low enough on the page for the clock to miss her hat
      const cz = (landed ? z * 0.2 : z * 0.9) - 0.32 * (1 - this.raised) * smooth(0.65, 1, k);
      // to begin with the lens is level with the floor above, which would be in the way
      g.rig.shot(dt, this.pos.set(0, above, cz), this.look.set(0, 0, cz), 66, 0, k < 0.1 ? 0.8 : k < GO ? 0.6 : undefined, up);
      g.drift.set(0, landed ? 0 : -speed, 0);
      g.aim(0, 0, 0);
    }
    this.over = t - dur;
  }

  private *door(dur: number): Script {
    const g = this.g;
    this.stage('street', 7);
    g.look('street', true);
    // full on the front of the building, so the canopy cuts a hard shadow for her to jump out of
    U.uSunDir.value.set(-0.62, 0.66, -0.58).normalize();
    this.prop('doorframe', 0.4);
    const leaf = this.prop('doorleaf', 0.4);
    leaf.position.set(-1.02, 0, 0.02);
    this.cast('jump', 0, 0, 1.6);
    g.hero.root.visible = g.hero.scarf.mesh.visible = false;
    g.aim(0, 0, -1.5);
    let t = this.over;
    let open = false;
    // it bursts open on the off-beat
    const bang = 0.5 * BEAT;
    const air = dur - bang;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = clamp((t - bang) / 0.1);
      leaf.rotation.y = easeOut(k, 3) * 2.05 + Math.sin(t * 40) * 0.06 * (1 - k);
      if (k > 0 && !open) {
        open = true;
        g.sfx('door');
        g.juice.shake(0.9);
        g.juice.burst(0.5, 6);
        g.bits.dust(0, 0.1, -0.6, 16, 2.4);
        g.hero.root.visible = g.hero.scarf.mesh.visible = true;
        g.hero.rate = 0.6 / air;
      }
      const j = clamp((t - bang) / air);
      const h = g.hero;
      h.root.position.set(lerp(0, -0.35, j), 0.14 + 2.3 * j * (1 - j * 0.86), lerp(1.1, -3.3, j));
      h.smear.value.set(0, -0.05, 0.5);
      if (open) h.update(dt, V(0, 0, 14));
      this.cam(dt, 0.7, 0.45, -4.6, -0.05, lerp(1.1, 1.35, j), 0, 60, 0.1);
      g.drift.set(0, 0, 6);
    }
  }

  // ---------------------------------------------------------------- between zones

  /** What gets her from one leg to the next. The first time it is told in full, and after that there is less time for it. */
  *before(id: ZoneId): Script {
    const g = this.g;
    const quick = g.day > 1;
    this.over = 0;
    if (id === 'bike') yield* this.borrow(quick);
    else if (id === 'bus') yield* this.board(quick);
    else if (id === 'station') yield* this.off();
    else if (id === 'train') yield* this.shut(quick ? 2 : 3);
    else if (id === 'office') yield* this.arrive(quick);
    if (id !== 'street' && !g.ready) g.sfx('cut');
    this.strike();
  }

  /** The band for the last so many beats before the next leg. */
  private lead(beats: number) {
    const g = this.g;
    g.audio.section('dash', Math.min(6, g.day - 1), 32 - Math.round(beats * 4));
  }

  /** The bus has gone. There is more than one way to get there, and some of them belong to other people. */
  private *borrow(quick: boolean): Script {
    const g = this.g;
    // on the first day there are nine beats to tell it in, and after that six
    yield* this.missed(quick ? 2 : 4, quick ? 6 : 8);
    if (!g.skip) yield* this.grab(quick ? 1.5 : 2);
    if (!g.skip) yield* this.mount(quick ? 0.5 : 0);
  }

  /** Flat on her front in the wet, and there it goes. It is still the same street, so there is no cut: the camera goes in to her, and the bus leaves the page. */
  private *missed(beats: number, music: number): Script {
    const g = this.g;
    const p = g.player;
    const h = g.hero;
    const [bus] = g.vehicles;
    g.state = 'cut';
    g.skip = false;
    g.staged = true;
    const x = h.root.position.x;
    const dur = beats * BEAT;
    const { wide } = layout(g.rig.aspect);
    // where there is time for it: a moment with nothing in it but that engine. Otherwise she does not even stop to think
    const slow = beats > 3;
    const hush = slow ? BEAT : 0;
    const from = slow ? 0 : 0.22;
    const near = this.raised ? { off: 90 / wide, eye: 0.62, at: 0.4, foot: 0.44 } : { off: 120 / wide, eye: 0.62, at: 0.36, foot: 0.2 };
    let v = p.speed;
    let away = v * 2.1;
    let t = 0;
    let band = false;
    let rang = false;
    let off = false;
    h.play('getup', 30, true);
    h.rate = 0;
    g.sfx('slide', 0.9, 0.7);
    g.sfx('depart');
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = clamp(t / dur);
      if (!band && t >= hush) {
        band = true;
        this.lead(music);
      }
      g.recoil(dt);
      v *= Math.exp(-6.5 * g.gdt);
      p.s += v * g.gdt;
      g.tumble(g.gdt);
      if (v > 1.2) g.bits.splash(x, 0, -p.s - 0.7, Math.random() < dt * 60 ? 3 : 0, v * 0.6, 0.7);
      if (bus) {
        away += 9 * g.gdt;
        bus.s += away * g.gdt;
        if (Math.random() < dt * 40) g.bits.smoke(-1.9, 0.4, -(bus.s - 5.9), 2, 1);
      }
      // she watches it go, looks round, and then there is no holding her
      const pose = lerp(from, 1, k);
      const go = clamp((pose - 0.8) / 0.2);
      h.seek(pose);
      if (pose > 0.5 && !rang) {
        rang = true;
        g.sfx('crank', 0.5, 1.06);
      }
      if (go > 0 && !off) {
        off = true;
        g.sfx('jump', 0.9, 1.1);
        g.bits.splash(x, 0, -p.s + 0.5, 12, -3, 0.9);
      }
      h.root.position.set(x, g.zone.ground(p.s), -p.s - 2.1 * go * go * go);
      h.body.rotation.x *= Math.exp(-10 * dt);
      h.smear.value.set(0, 0, Math.max(0.01 * v, 0.5 * go * go));
      h.update(dt, V(0, 0, Math.max(v, 12 * go)));
      g.pan(p.s);
      U.uBend.value.w = -p.s;
      g.rig.side(dt, { dt: g.gdt, s: p.s, y: p.y, speed: v, rush: 0, ground: g.zone.ground, close: easeInOut(clamp((t - 0.05) / Math.min(0.9, dur * 0.8))), near });
      g.drift.set(0, 0, -v);
      g.aim(-3, 0, -p.s - 4);
    }
    this.over = t - dur;
  }

  /** Somebody's. It happens to be the nearest. */
  private *grab(beats: number): Script {
    const g = this.g;
    const { hand } = g;
    const calm = g.juice.calm;
    this.stage('street', 2.2);
    U.uSunDir.value.set(0.5, 0.72, 0.42).normalize();
    // in the shade of a wall: what light there is falls on her hand
    U.uHorizon.value.set(0.13, 0.17, 0.19);
    U.uZenith.value.set(0.2, 0.25, 0.27);
    U.uSunGlow.value.set(0.13, 0.17, 0.19);
    const dur = beats * BEAT;
    this.prop('ground_a', 0.3, 0.72).position.set(-6.6, -1.1, 0);
    // hers, with the grip at the origin, and the crowd that it is stuck in
    const bike = new THREE.Group();
    this.set.add(bike);
    this.prop('grip', 1, 0, bike);
    const rng = new Rng(11);
    const rest: { m: THREE.Object3D; x: number; at: number }[] = [];
    for (let i = 0; i < 10; i++) {
      // next to hers, and behind it, as tight as they will go
      const [row, n] = [i < 6 ? 0 : 1, i < 6 ? i : i - 6];
      const m = this.prop(`bike_${'bca'[i % 3]}`, rng.next(), 0.5 + 0.05 * (n + 2 * row));
      const lean = rng.range(-0.1, 0.14);
      m.position.set(-0.7 - 0.5 * n + 0.9 * row, -1.1, 0.5 + 0.36 * n + 1.5 * row);
      m.rotation.set(0, rng.range(-0.22, 0.2), lean);
      rest.push({ m, x: lean, at: 0.02 + 0.02 * i });
    }
    this.set.add(hand.root);
    const land = 0.46 * dur;
    const pull = 0.78 * dur;
    let t = this.over;
    let got = false;
    let gone = false;
    const smear = V();
    const at = V();
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      // in from the edge of the page, and a little beyond it; then down
      const k = clamp(t / land);
      const e = easeOut(k, 1.9);
      const shut = clamp((t - 0.7 * land) / (0.42 * land));
      const held = clamp((t - land) / 0.05);
      const go = clamp((t - pull) / (dur - pull));
      const yank = go * go;
      const jolt = held * Math.exp(-Math.max(0, t - land) * 16);
      const wait = held * (1 - go) * 0.0012 * Math.sin(t * 70);
      bike.position.set(0.26 * yank, 0.34 * yank - 0.012 * jolt + wait, 0.1 * yank);
      bike.rotation.set(0.5 * yank - 0.05 * jolt, -0.2 * yank, 0.25 * yank - 0.03 * jolt);
      at.set(0, lerp(0.045, 0, smooth(0.62, 1, k)) + 0.03 * Math.sin(Math.PI * k), lerp(0.42, 0, e));
      hand.root.position.copy(at).applyEuler(bike.rotation).add(bike.position);
      hand.root.rotation.set(bike.rotation.x + lerp(0.34, 0, smooth(0.5, 1, k)), bike.rotation.y + lerp(-0.2, 0, e), bike.rotation.z + lerp(0.3, 0, smooth(0.4, 1, k)));
      smear.set(0, 0, 0.16 * (1 - k)).add(at.set(-0.1 * go * (1 - go), -0.2 * go * (1 - go), 0));
      hand.pose(shut, Math.max(jolt, go > 0 ? 1 : 0.35 * held), [lerp(8, 20, e) - 10 * yank, lerp(-4, 6, e)], smear);
      if (k >= 1 && !got) {
        got = true;
        g.sfx('bump', 0.9, 1.5);
        g.sfx('crank', 0.9);
        if (!calm) g.juice.shake(0.35);
      }
      if (go > 0 && !gone) {
        gone = true;
        g.sfx('clatter', 0.8, 1.15);
        g.sfx('whoosh', 0.6, 1.2);
        if (!calm) g.juice.shake(0.6);
      }
      // the rest of them feel it
      for (const r of rest) {
        const s = t - land - r.at;
        r.m.rotation.z = r.x + (s > 0 ? 0.02 * Math.exp(-s * 7) * Math.sin(s * 40) : 0) - 0.1 * yank;
      }
      const up = this.raised;
      const d = lerp(1.06, 1, easeOut(clamp(t / dur), 2));
      this.cam(dt, 0.33 * d, 0.165 * d, -0.25 * d, 0, 0.004 - 0.02 * up, 0.03 - 0.02 * up, 36, 0.1 - 0.06 * k, 0.04);
      g.drift.set(0, 0, 0);
      g.aim(0, 0, 0);
    }
    this.over = t - dur;
  }

  /** Out it comes, and it is hers before it has both wheels on the ground. This is the next leg's own road, and when she is in the saddle that simply goes on. */
  private *mount(late: number): Script {
    const g = this.g;
    const h = g.hero;
    const p = g.player;
    g.build('bike');
    const calm = g.juice.calm;
    g.state = 'cut';
    g.staged = true;
    g.skip = false;
    this.strike();
    FX.shutter = 1 / 72;
    const begin = late * BEAT;
    // how far she has come, and how fast that is: on foot, and then no longer
    const on = 0.64;
    const walk = 7.6;
    const v0 = 2 * walk * (on - PULL);
    const top = Math.min(p.speed, 21);
    const rest = MOUNTING - on;
    const push = (top - v0 - 2 * walk * rest) / rest ** 2;
    const way = (t: number) => {
      const u = Math.max(0, Math.min(t, on) - PULL);
      const r = Math.max(0, t - on);
      return walk * u * u + v0 * r + walk * r * r + (push * r ** 3) / 3;
    };
    const pace = (t: number) => (t < on ? 2 * walk * Math.max(0, t - PULL) : v0 + 2 * walk * (t - on) + push * (t - on) ** 2);
    const all = way(MOUNTING);
    h.play('mount', 60, true);
    h.rate = 0;
    h.seek(begin / MOUNTING);
    h.snap();
    const fell = g.parked.map(() => false);
    let t = begin + this.over;
    let out = false;
    let stepped = 0;
    g.fresh = true;
    while (t < MOUNTING && !g.skip) {
      const dt = yield;
      t += dt;
      const s = way(t) - all;
      const v = pace(t);
      const side = 1 - smooth(0.05, 0.94, t);
      h.root.position.set(MOUNT.x * side, 0, -s);
      // it is pointed at the road first, and then along it
      h.root.rotation.y = 0.62 * Math.sin(Math.PI * clamp((t - 0.1) / 0.84) ** 0.7);
      h.body.rotation.z = 0.16 * Math.sin(Math.PI * clamp((t - 0.45) / 0.5));
      h.seek(t / MOUNTING);
      g.bike.rear(...reared(t));
      g.bike.steer = 0.3 * Math.sin(Math.PI * clamp((t - 0.3) / 0.6));
      g.bike.update(dt, v, 0);
      h.smear.value.set(0, 0, 0.012 * v);
      h.update(dt, V(0, 0, 3 + v));
      if (t > 0.1 && !out) {
        out = true;
        g.sfx('clatter', 1);
        g.sfx('whoosh', 0.8, 0.9);
        g.juice.shake(0.7);
        g.bits.dust(MOUNT.x, 0, 6.2, 8, 1.3);
      }
      for (const [n, when] of [0.28, 0.43, 0.55].entries())
        if (t > when && stepped <= n) {
          stepped = n + 1;
          g.sfx('step', 1, 0.9 + 0.1 * n);
          g.bits.dust(h.root.position.x - 0.4, 0, -s, 3, 1, v);
        }
      // one of them goes, and so do all the others
      for (const [i, q] of g.parked.entries()) {
        const k = clamp((t - 0.16 - i * 0.075) / 0.36);
        const last = i === g.parked.length - 1;
        const lies = last ? 1.38 : 1.02 + 0.05 * (i % 2);
        q.rz = lerp(-0.11, -lies, easeIn(k, 2.1));
        if (k >= 1 && !fell[i]) {
          fell[i] = true;
          if (i % 2 === 0) g.sfx('bowl', 0.5, 1.5 - 0.08 * i);
        }
        q.track.write(q);
      }
      // it backs away in front of her, and falls in with how the leg is going to begin. Should that be a cut, it stays where it is
      const to = g.opening(Math.min(0, t - MOUNTING));
      const e = calm ? 0 : easeInOut(clamp(t / MOUNTING));
      const up = this.raised;
      const { x } = h.root.position;
      this.cam(
        dt, x + lerp(-0.35, to.at.x, e), lerp(0.95, to.at.y, e), -s + lerp(-3.5 - 0.6 * up, to.at.z, e),
        x + lerp(0.5 - 0.3 * up, 0, e), lerp(0.82 - 0.1 * up, 1.18, e), -s - 0.22, 50, 0.07 * (1 - e), 0.05,
      );
      g.rig.ease(1 - smooth(0.5, 1, e), to.way, to.fov);
      g.drift.set(0, 0, -v);
      g.aim(0, 0, -s - 8);
      g.stage.update(0, 75, g.zone.ahead);
    }
    for (const q of g.parked) {
      q.rz = Math.min(q.rz, -1);
      q.track.write(q);
    }
    g.bike.rear(0, 0);
    g.bike.steer = 0;
    h.root.rotation.set(0, 0, 0);
    h.body.rotation.set(0, 0, 0);
    h.rate = 1;
    h.play('bike', 60, true);
    h.snap(false);
    // the leg takes her over where she has got to, and not a frame behind it
    p.s = Math.max(0, way(t) - all);
    g.intro = Math.max(0, t - MOUNTING);
    p.speed = top;
    g.ready = true;
  }

  /** Off the bike and in through the bus doors, seen side-on, in the longest half second of the day. */
  private *leap(): Script {
    const g = this.g;
    g.state = 'cut';
    g.skip = false;
    g.staged = g.fresh = true;
    g.sfx('whoosh', 1, 0.8);
    g.sfx('pulse');
    g.bits.clear();
    this.strike();
    U.uGlow.value = 1;
    // the zone's own street is still standing; only the bus is new
    for (const v of g.vehicles) v.hidden = true;
    const bus = new THREE.Group();
    this.set.add(bus);
    this.prop('bus', 0.5, 0, bus);
    const doorZ = -1.65;
    this.prop('busdoor', 0.5, 0, bus).position.set(1.29, 0, doorZ);
    const bike = new THREE.Group();
    this.set.add(bike);
    for (const [n, x, y, z] of [['hbike_frame', 0, 0, 0], ['hbike_front', 0, 0, 0], ['hbike_wheel', 0, 0.34, 0.52], ['hbike_wheel', 0, 0.34, -0.6]] as const) this.prop(n, 1, 0, bike).position.set(x, y, z);
    g.bike.root.visible = false;
    this.cast('jump', 0, 0, 0);
    g.hero.rate = 0.5;
    const cx = -1.2;
    const dur = 3 * BEAT;
    let t = 0;
    let s = g.player.s;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = t / dur;
      s += 17 * dt;
      const z = -s;
      bus.position.set(cx, 0, z);
      // quick, then hanging in the air, then quick
      const j = clamp(k + 0.125 * Math.sin(k * TAU));
      const h = g.hero;
      h.root.position.set(lerp(1.35, cx + 1.3, easeIn(j, 2.4)), lerp(0.7, 0.42, j) + 0.8 * Math.sin(Math.PI * Math.min(1, j * 1.04)), z + lerp(4.9, doorZ, j));
      h.root.rotation.y = lerp(0, 0.95, easeIn(j, 2));
      h.body.rotation.x = lerp(0.16, -0.3, j);
      h.smear.value.set(0.1, -0.08, 0.2 + 0.5 * Math.abs(j - 0.5));
      h.update(dt, V(0.5, 0, 17));
      bike.position.set(1.8 + k * 0.4, 0.35 * Math.abs(Math.sin(k * 5)), z + 5.6 + k * 4.2);
      bike.rotation.set(-k * 2.6, 0.2 + k * 1.3, k * 1.5);
      // on a wide page she has to stay clear of the clock
      const clear = 0.75 * (1 - this.raised) * (1 - j * j);
      this.cam(dt, lerp(4.3, 3.5, j), lerp(0.8, 1.3, j), z + lerp(3.3, -0.4, j), cx + 1.3, lerp(1.9, 1.4, j) + clear, z + lerp(2.6, -1.35, j), lerp(76, 58, easeIn(j, 2)), 0.07 - j * 0.14);
      g.drift.set(0, 0, -30);
      g.aim(0, 0, z - 4);
      g.stage.update(s, 40, 60);
    }
    g.juice.burst(1, 5);
    g.juice.flash(0.9, 7);
    g.juice.shake(0.7);
    g.sfx('door', 1, 0.8);
  }

  /** In, and it does not go anywhere, and out. */
  private *board(quick: boolean): Script {
    const g = this.g;
    yield* this.leap();
    if (!g.skip) yield* this.wedged(quick ? 2 : 4);
    if (!g.skip) yield* this.out();
  }

  /** Everybody else is on it as well, and none of them has noticed that it has stopped. She has, and she looks to one side, and to the other. */
  private *wedged(beats: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('bus', 8);
    for (const c of [U.uHorizon, U.uZenith, U.uSunGlow]) c.value.set(0.96, 0.93, 0.86);
    U.uSunDir.value.set(0.8, 0.52, -0.3).normalize();
    for (const z of [-2.25, 3.75, 9.75, 15.75]) this.prop('busin', 0.5).position.set(0, 0, z);
    // the way out, a little behind her, with the day coming in all the way round it
    const at = 0.42;
    this.prop('r_hatchin', 0.5).position.set(0, 2.395, at);
    const lid = this.prop('r_lid', 0.5);
    lid.position.set(0, 2.355, at + 0.48);
    const rng = new Rng(g.day * 23 + 2);
    const folk: { m: THREE.Mesh; ry: number; slow: number }[] = [];
    // as near as they can get, then the rest of the bus, and two with their backs to us
    for (const [n, x, z, ry, dark] of [
      ['p6', -0.47, -0.04, -0.75, 0.4], ['p1', 0.5, 0.0, 0.7, 0.42], ['p2', -0.24, 0.52, -0.3, 0.55], ['p8', 0.36, 0.56, 0.35, 0.55], ['p7', 0.98, 0.3, 0.9, 0.62], ['p4', -0.98, 0.34, -0.6, 0.62],
      ['p3', 0.06, 1.15, 2.6, 0.7], ['p5', -0.62, 1.1, 0.4, 0.7], ['p1', 0.74, 1.2, -0.5, 0.72], ['p4', 1.45, 0.95, 1.2, 0.72], ['p6', -1.5, 1.0, -1.1, 0.72], ['p2', 0.3, 1.9, 0.2, 0.78], ['p8', -0.45, 1.85, 2.9, 0.78], ['p7', -1.1, 1.9, 0.5, 0.78], ['p3', 1.15, 2.0, 0.1, 0.78],
      ['p5', -0.74, -0.66, -2.5, 0.94], ['p3', 0.82, -0.62, 2.3, 0.94],
    ] as const) {
      const m = this.prop(n, rng.next(), dark);
      m.position.set(x, 0, z);
      folk.push({ m, ry, slow: 0.03 * Math.abs(x) + rng.range(0, 0.04) });
    }
    this.cast('wedge', 0, 0, 0);
    h.rate = 0;
    // told backwards from when she is out of there: whoever has less time has heard the first half of it before
    const all = 4 * BEAT;
    const go = 0.9 * all;
    let t = all - beats * BEAT + this.over;
    let honks = 0;
    let band = false;
    let off = false;
    h.seek(t / all);
    this.settle();
    if (t < 0.1) {
      g.sfx('brake');
      g.sfx('thump', 0.35, 1.3);
    }
    while (t < all && !g.skip) {
      const dt = yield;
      t += dt;
      if (!band && t >= all - BEAT) {
        band = true;
        this.lead(4);
      }
      // (and so do all those behind it)
      const honk = HONKS[honks];
      if (honk && t > honk[0]) {
        g.sfx('horn', honk[1], honk[2]);
        honks++;
      }
      // it stops, and a moment later so does everybody in it
      const lurch = (at: number) => Math.sin(Math.PI * clamp(at / 0.36)) * 0.15 - Math.sin(Math.PI * clamp((at - 0.3) / 0.34)) * 0.07 + Math.sin(Math.PI * clamp((at - 0.58) / 0.3)) * 0.02;
      const up = Math.max(0, t - go);
      const apart = easeOut(clamp(up / 0.08), 2);
      for (const f of folk) {
        const lean = lurch(t - f.slow);
        const near = Math.abs(f.m.position.x) < 0.6 && Math.abs(f.m.position.z) < 0.2 ? Math.sign(f.m.position.x) : 0;
        f.m.rotation.set(-lean, f.ry, -0.16 * near * apart);
      }
      if (up > 0 && !off) {
        off = true;
        g.sfx('jump', 1, 1.2);
        g.sfx('whoosh', 0.9, 1.3);
      }
      h.seek(t / all);
      h.root.position.set(0, 14 * up * up, 0.34 * easeOut(clamp(up / 0.1), 1.5));
      h.body.rotation.set(-lurch(t) * 0.9, 0, 0);
      h.smear.value.set(0, -1.2 * up, 0);
      h.update(dt, V(0, -60 * up, 3 * lurch(t)));
      // her hands get there first
      lid.rotation.set(OPEN * easeIn(clamp((up - 0.055) / 0.07), 1.5), Math.PI, 0, 'YXZ');
      // in close, and then up along with her eyes
      const tall = this.raised;
      const e = easeInOut(clamp((t - 0.66) / 0.4));
      const shake = lurch(t) * 0.12;
      this.cam(
        dt, lerp(0.16, 0.1, e), lerp(1.2, 1.04, e) - 0.06 * tall, lerp(-1.3, -1.44, e) - 0.16 * tall - shake,
        lerp(0.01, 0, e), lerp(1.5, 1.74, e) - 0.05 * tall, 0.02, lerp(46, 54, e), 0.05 - 0.05 * e + 0.25 * shake, 0.04,
      );
      g.drift.set(0, 0, 0);
      g.aim(0, 0, 0.5);
    }
    g.juice.flash(0.5, 14);
    this.over = t - all;
  }

  /** There is one way out of a bus that nobody else has thought of. It is the first roof of the next leg, and once she is on it that simply goes on. */
  private *out(): Script {
    const g = this.g;
    const h = g.hero;
    const p = g.player;
    g.build('bus');
    const calm = g.juice.calm;
    g.state = 'cut';
    g.staged = true;
    g.skip = false;
    this.strike();
    FX.shutter = 1 / 72;
    const lid = g.vehicles[1]!;
    g.waiting?.settle(true);
    const all = 3 * BEAT;
    // up like a cork, down on her feet, and then the rest of it to get going in
    const top = 0.36;
    const down = 0.64;
    const over = 1.2;
    const fast = Math.min(p.speed, 21);
    const rest = all - down;
    const slow = (-HATCH - (fast * rest) / 2) / (down - 0.12 + rest / 2);
    const way = (t: number) => slow * Math.max(0, Math.min(t, down) - 0.12) + (t > down ? slow * (t - down) + ((fast - slow) * (t - down) ** 2) / (2 * rest) : 0);
    const pace = (t: number) => (t < 0.12 ? 0 : t < down ? slow : lerp(slow, fast, (t - down) / rest));
    const high = (t: number) => (t < top ? lerp(-2.1, over, easeOut(t / top, 2)) : over * (1 - clamp((t - top) / (down - top)) ** 2));
    let t = this.over;
    let out = false;
    let stopped = false;
    let landed = false;
    this.cast('vault', 0, high(t), -HATCH);
    h.rate = 0;
    h.seek(0);
    this.settle(V(0, -12, 0));
    g.fresh = true;
    while (t < all && !g.skip) {
      const dt = yield;
      t += dt;
      const s = HATCH + way(t);
      const y = high(t);
      const v = pace(t);
      if (!out) {
        out = true;
        g.sfx('hatch');
        g.juice.shake(0.7);
        if (g.waiting?.scare()) g.sfx('flap', 1);
        g.bits.dust(0, 0.05, -HATCH, 10, 1.5);
        g.bits.sheets(0, 0.3, -HATCH, 5, 2.4, 0, 0);
      }
      // over it goes, hits the roof behind it, and thinks about coming back
      const k = clamp(t / 0.15);
      lid.rx = OPEN * (k < 1 ? k : 1 - 0.16 * Math.exp(-(t - 0.15) * 9) * Math.abs(Math.sin((t - 0.15) * 16)));
      if (k >= 1 && !stopped) {
        stopped = true;
        g.juice.shake(0.35);
      }
      if (t > down && !landed) {
        landed = true;
        g.sfx('land', 0.8);
        g.sfx('tin', 1.6, 0.8);
        g.bits.dust(0, 0, -s, 8, 1.3);
        h.play('run', 30, true);
        h.rate = 0.92 + fast * 0.023;
      }
      if (!landed) h.seek(t < top ? 0.24 * (t / top) : lerp(0.24, 1, (t - top) / (down - top)));
      h.root.position.set(0, y, -s);
      h.body.rotation.x = landed ? 0 : lerp(0.12, -0.14, clamp(t / down));
      const up = t < top ? 1 - t / top : 0;
      h.smear.value.set(0, -0.4 * up, 0.012 * v);
      // a wind from one side, or from in front of her the scarf is nothing but a chimney
      h.update(dt, V(11 * clamp(t / 0.2) * (1 - clamp((t - down) / (all - down))), -26 * up, 5 + v));
      g.waiting?.update(dt);
      // it is there before she is, and then it backs away in front of her and falls in with how the leg is going to begin. Should that be a cut, it stays where it is
      const to = g.opening(Math.min(0, t - all));
      const e = calm ? 0 : easeInOut(clamp((t - 0.1) / (all - 0.1)));
      const tall = this.raised;
      const rise = Math.max(0, y);
      this.cam(
        dt, lerp(-0.9, to.at.x, e), lerp(1.15, to.at.y, e), -s + lerp(-3.3 - 0.7 * tall, to.at.z, e),
        0, lerp(0.8 - 0.1 * tall, 1.18, e) + lerp(1.05, 0.55, tall) * rise * (1 - 0.4 * e), -s - 0.22, 58, 0.1 * (1 - e), 0.05,
      );
      g.rig.ease(1 - smooth(0.5, 1, e), to.way, to.fov);
      g.drift.set(0, 0, -v);
      g.aim(0, 0, -s - 6);
      g.stage.update(0, 75, g.zone.ahead);
    }
    lid.rx = OPEN;
    // whoever was sitting there is on its way by now, or never was
    if (t < all) g.waiting?.settle(false);
    h.root.rotation.set(0, 0, 0);
    h.body.rotation.set(0, 0, 0);
    h.rate = 1;
    h.play('run', 60, false);
    h.snap(false);
    p.s = Math.max(0, HATCH + way(t));
    g.intro = Math.max(0, t - all);
    p.speed = fast;
    g.ready = true;
  }

  /** The front of the queue is at a crossing, and on the other side of that there is a way down to where nothing can be stuck. It is still the same street, so there is no cut. */
  private *off(): Script {
    const g = this.g;
    const p = g.player;
    const { cam } = g.rig;
    g.state = 'cut';
    g.skip = false;
    g.staged = false;
    const edge = g.level.length + BRINK;
    const door = edge + ACROSS;
    const steps = 2.5;
    this.lead((door + 1.1 - p.s) / ((p.speed + p.cruise) / 2) / BEAT + steps);
    // whichever of them she is on, it is the one in the middle that is nearest
    if (p.lane !== 1) p.move(1 - p.lane);
    while (p.s < edge - 0.55) {
      const dt = yield;
      if (g.skip) return;
      g.coast(g.gdt, dt);
    }
    // however fast she is, it has to take her in under the sign
    const fly = (door + 0.6 - p.s) / p.speed;
    const time = airTimeAt(p.cruise);
    const pull = (8 * p.jumpH) / (time * time);
    const low = -1.75;
    p.jump((((low - p.y) / fly + (pull * fly) / 2) * time) / (4 * p.jumpH));
    g.sfx('whoosh', 0.8, 1.1);
    const at = cam.position.clone();
    const way = cam.quaternion.clone();
    const { fov } = cam;
    const back = at.z + p.s;
    const tall = this.raised;
    let t = 0;
    while (p.s < door + 1.1 && !g.skip) {
      const dt = yield;
      t += dt;
      g.coast(g.gdt, dt);
      // it goes over the edge after her
      const e = g.juice.calm ? 0 : easeInOut(clamp(t / fly));
      this.cam(dt, lerp(at.x, p.x * 0.8, e), at.y - 1.5 * e, back - p.s - 0.5 * e, lerp(at.x, p.x, e), lerp(0.9, -0.5 - 0.3 * tall, e), -p.s - lerp(9, 5, e), lerp(72, 66, e));
      g.rig.ease(easeInOut(clamp(t / (fly * 0.7))), way, fov);
    }
    this.over = Math.min(0.03, Math.max(0, (p.s - door - 1.1) / p.speed));
    if (!g.skip) yield* this.under(steps);
  }

  /** And down to where the trains are. There are twenty-six steps, and she does not need a single one of them. */
  private *under(beats: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('street', 15);
    U.uSunDir.value.set(0.34, 0.72, 0.6).normalize();
    for (const c of [U.uHorizon, U.uZenith, U.uSunGlow]) c.value.set(0.96, 0.94, 0.88);
    U.uFog.value.set(0.0005, 1.5, 0.4, 0);
    this.prop('stairs', 0.4);
    this.prop('wayout', 0.4).position.set(-2.5, 3.05, -0.9);
    const road = this.prop('ground_a', 0.3);
    road.rotation.y = Math.PI / 2;
    road.position.set(0, 0, 7.4);
    // the front of the queue, and all of it has been looking at that sign for an hour
    const front = 4;
    for (const [n, x, z, long] of [['r_bus2', -2.85, 0.5, 11.4], ['r_bus', 0, 0, 11.4], ['r_lorry', 2.85, 0.9, 7.2]] as const) this.prop(n, 0.5).position.set(x, 0, front + z + long / 2);
    const from = V(0.3, 1.9, 3.2);
    const to = V(-0.1, -3.75, -8.3);
    this.cast('jump', from.x, from.y, from.z);
    h.rate = 0;
    h.seek(0.08);
    this.settle(V(0, -2, 14));
    h.rate = 0.42;
    const dur = beats * BEAT;
    const lift = 0.6;
    const drop = (2 * (lift * dur + from.y - to.y)) / dur ** 2;
    let t = this.over;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = t / dur;
      const z = lerp(from.z, to.z, k);
      const y = from.y + lift * t - 0.5 * drop * t * t;
      h.root.position.set(lerp(from.x, to.x, k), y, z);
      h.body.rotation.x = lerp(-0.12, 0.12, k);
      h.smear.value.set(0, 0.2 * k, 0.3);
      h.update(dt, V(0, -9 * k, 14));
      // it starts with the whole flight, and by the end there is nothing but her
      const up = this.raised;
      const e = easeIn(clamp(k), 1.6);
      this.cam(dt, 0.5, -3.3, -9.9, lerp(0.1, to.x, e), lerp(1.5 - 1.2 * up, y + 1.35 - 0.4 * up, e), lerp(1, z, e), 50, -0.09 + 0.06 * e, 0.06);
      g.drift.set(0, 0, -12);
      g.aim(0, -2, -3);
    }
    this.over = t - dur;
    g.sfx('train', 0.5, 1.2);
  }

  /** It is about to leave. They all are, always. */
  private *shut(beats: number): Script {
    const g = this.g;
    this.stage('station', 9);
    this.prop('mdoor_frame', 0.1);
    const L = this.prop('mdoor_leaf', 0.1);
    const R = this.prop('mdoor_leaf', 0.1);
    L.rotation.y = Math.PI;
    // the platform she is leaving, turned to face the doors
    for (const x of [-12, 0, 12]) {
      const hall = this.prop('platform', 0.2);
      hall.rotation.y = -Math.PI / 2;
      hall.position.set(x, 0, 4.8);
    }
    const rng = new Rng(g.day * 31 + 5);
    for (const [n, x, z] of [['p2', -1.5, 3.4], ['p6', 1.9, 4.6], ['p1', -3.1, 6.2], ['p8', 0.9, 8.6], ['p5', 3.4, 7.4]] as const) {
      const m = this.prop(n, rng.next(), 0.3);
      m.position.set(x, 0, z);
      m.rotation.y = rng.range(-0.6, 0.6);
    }
    // and the people already in there, keeping their elbows in
    for (const [n, x, z, ry] of [['p4', -2.0, -0.95, 0.5], ['p7', 2.15, -0.9, -0.4]] as const) {
      const m = this.prop(n, rng.next(), 0.35);
      m.position.set(x, 0, z);
      m.rotation.y = ry;
    }
    const h = g.hero;
    const all = 3 * BEAT;
    const jump = 0.6;
    const through = 0.83;
    const pace = 13;
    let t = all - beats * BEAT + this.over;
    let off = false;
    let slam = false;
    this.cast('run', 0, 0, pace * through);
    this.settle(V(0, 0, 14));
    h.rate = 1.5;
    g.sfx('gate');
    this.lead(beats);
    while (t < all && !g.skip) {
      const dt = yield;
      t += dt;
      // they wait for nobody, but they do take their time over it
      const gap = lerp(0.8, 0.02, easeIn(clamp((t - 0.24) / 0.68), 1.7));
      R.position.set(gap, 0, 0);
      L.position.set(-gap, 0, -0.065);
      const k = clamp((t - jump) / (all - jump));
      if (t > jump && !off) {
        off = true;
        h.play('jump', 24, true);
        h.rate = 1.1;
        g.sfx('jump', 1, 1.05);
      }
      // round whoever is in the way, then turn sideways and hope
      const far = pace * (through - t);
      const swerve = Math.sin(clamp((through - t) / 0.62) * TAU);
      h.root.position.set(0.03 - 0.17 * Math.max(0, far) + 0.3 * swerve, 0.1 + 0.34 * Math.sin(Math.PI * clamp(k * 1.15)), far);
      h.root.rotation.y = lerp(-0.17, 1.15, smooth(0.1, 0.55, k));
      h.body.rotation.x = lerp(0.1, -0.2, k);
      h.body.rotation.z = 0.2 * swerve * (k > 0 ? 0 : 1);
      h.smear.value.set(0, 0, 0.35);
      h.update(dt, V(0, 0, 14));
      if (t > 0.92 && !slam) {
        slam = true;
        g.juice.shake(0.8);
        g.sfx('slam', 0.9, 0.7);
      }
      const e = clamp(t / all);
      const up = this.raised;
      this.cam(dt, lerp(0.75, 0.5, e), lerp(1.3, 1.05, e), lerp(-3.5, -2.7, easeIn(e, 2)) - 0.3 * up, lerp(0.05, -0.05, e), 1.16 - 0.1 * up, 0, 50, -0.08 + e * 0.05, 0.05);
      g.drift.set(0, 0, 5);
      g.aim(0, 0, 1);
    }
    g.juice.burst(0.8, 6);
    this.over = t - all;
  }

  /** The last of it, and every door in the city between her and her desk. */
  private *arrive(quick: boolean): Script {
    const g = this.g;
    // all of this comes later than the rest of the game. Should it still be on its way, she will have to do without it
    const there = g.assets.has('hq');
    yield* this.crowd(there && quick ? 8 : 0);
    if (!g.skip) yield* this.climb();
    if (!there) {
      g.juice.flash(1, 6);
      return;
    }
    // no two days are the same, except that they are
    if (!g.skip && (!quick || g.day % 2 === 0)) yield* this.front(quick ? 2 : 2.5);
    if (!g.skip && (!quick || g.day % 2 === 1)) yield* this.lobby(quick ? 2 : 1.5);
  }

  /** A wall of black coats, and then it opens. */
  private *crowd(skip: number): Script {
    const g = this.g;
    this.stage('train');
    U.uHorizon.value.set(0.96, 0.93, 0.86);
    U.uZenith.value.set(0.96, 0.93, 0.86);
    U.uSunGlow.value.set(1, 0.97, 0.9);
    const folk: { m: THREE.Mesh; x: number; z: number }[] = [];
    const rng = new Rng(g.day * 17 + 4);
    const names = ['p1', 'p2', 'p3', 'p5', 'p6', 'p8'];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 15; i++) {
        const m = this.prop(rng.pick(names), rng.next(), 0.93);
        const x = (i - 7) * 0.5 + (r % 2) * 0.25 + rng.range(-0.08, 0.08);
        m.position.set(x, 0, -r * 0.55);
        m.rotation.y = rng.range(-0.5, 0.5) + (rng.chance(0.4) ? Math.PI : 0);
        folk.push({ m, x, z: -r * 0.55 });
      }
    this.cast('run', 0, 0, -9, Math.PI);
    this.settle(V(0, 0, -15));
    let t = 0;
    let burst = false;
    const hush = 0.3;
    const dur = hush + 1.25 * BEAT;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = clamp((t - hush) / 0.34);
      const e = easeOut(k, 3);
      for (const f of folk) {
        const side = f.x >= 0 ? 1 : -1;
        f.m.position.x = f.x + side * e * Math.max(0.5, 1.75 - Math.abs(f.x) * 0.32);
        f.m.rotation.z = -side * e * 0.5;
      }
      if (k > 0 && !burst) {
        burst = true;
        g.juice.burst(1, 2.6);
        g.juice.shake(0.7);
        g.sfx('crash', 0.7, 1.3);
        // from here to the office it is drums
        g.audio.section('rush', Math.min(6, g.day - 1), 32 + skip);
      }
      const h = g.hero;
      h.rate = 1.7;
      h.root.position.z = lerp(-8, 0.9, easeIn(clamp((t - 0.12) / 0.6), 1.6));
      h.smear.value.set(0, 0, -0.5);
      h.update(dt, V(0, 0, -15));
      this.cam(dt, 0, 1.2, 2.75 - t * 0.35, 0, 1.22, 0, 60, 0.05);
      g.drift.set(0, 0, -7);
    }
    this.over = t - dur;
  }

  /** Up and out of the ground, with her shadow a step behind. */
  private *climb(): Script {
    const g = this.g;
    this.stage('street', 14);
    U.uSunDir.value.set(0.25, 0.42, -0.85).normalize();
    for (let i = 0; i < 3; i++) {
      const st = this.prop('stairs', 0.2 + i * 0.2);
      st.rotation.y = Math.PI;
      st.position.set(0, 4.8 * i, -10 * i);
    }
    this.cast('run', 0, -4.8, 10);
    this.settle(V(0, -5, 15));
    // the steps rise under the camera too: about half a metre for every metre ahead of her
    const shots = [
      { until: 1 * BEAT, p: [-0.9, 0.2, 2.9], l: [0, 1.5, -2], f: 76, r: -0.14 },
      { until: 1.9 * BEAT, p: [1.7, 3.7, -4.0], l: [0, 0.95, 0.2], f: 50, r: 0.12 },
      { until: 2.75 * BEAT, p: [2.3, 1.25, -0.4], l: [0, 1.25, -0.5], f: 62, r: -0.1 },
    ];
    let t = this.over;
    let shot = 0;
    let wiped = false;
    g.sfx('whoosh', 0.9);
    while (t < shots[2]!.until && !g.skip) {
      const dt = yield;
      t += dt;
      if (t > shots[0]!.until - 0.1 && !wiped) {
        wiped = true;
        g.juice.wipe(1, 0.2, () => (shot = 1));
        g.sfx('whoosh', 0.9, 1.15);
      }
      if (t > shots[1]!.until && shot === 1) {
        shot = 2;
        g.sfx('whoosh', 0.9, 1.3);
      }
      const d = 1.5 + t * 15;
      const z = 10 - d;
      const y = -4.8 + (4.8 / 10) * d;
      const h = g.hero;
      h.rate = 1.7;
      h.root.position.set(Math.sin(t * 3) * 0.3, y + 0.1, z);
      h.body.rotation.x = -0.12;
      h.smear.value.set(0, -0.18, 0.4);
      h.update(dt, V(0, -5, 15));
      const c = shots[shot]!;
      const x = h.root.position.x;
      this.cam(dt, x + c.p[0]!, y + c.p[1]!, z + c.p[2]!, x + c.l[0]!, y + c.l[1]!, z + c.l[2]!, c.f, c.r);
      g.drift.set(0, 5, -15);
      g.aim(0, y, z);
    }
    this.over = Math.max(0, t - shots[2]!.until);
  }

  /** Forever Limited. From across the square it is as flat as a drawing of itself, and she is the only thing in it that moves, if you do not count the sun. */
  private *front(beats: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('street', 46);
    FX.shutter = 1 / 200;
    U.uSunDir.value.set(-0.5, 0.62, 0.6).normalize();
    U.uFog.value.set(0.0012, 1.5, 0.4, 0);
    this.prop('hq', 0.5);
    const at = 12.85;
    const late = 9 * 60 - g.left / 60;
    const hands = (['hq_hour', 'hq_min', 'hq_sec'] as const).map((n, i) => {
      const m = this.prop(n, 1);
      m.position.set(0, at, 0);
      m.rotation.z = -TAU * ((late / [720, 60, 1][i]!) % 1);
      return m;
    });
    const shade = this.prop('shade');
    shade.layers.set(CAST_LAYER);
    shade.position.z = 34;
    const rng = new Rng(7);
    for (const x of [-32.2, -25, -17.8, -10.6, 10.6, 17.8, 25, 32.2]) {
      const m = this.prop(rng.chance(0.5) ? 'tree_a' : 'tree_b', rng.next());
      m.position.set(x, 0.5, 9.4);
      m.rotation.y = rng.range(0, TAU);
      m.scale.setScalar(rng.range(0.85, 1.05));
    }
    const dur = beats * BEAT;
    const pace = 17.5;
    const up = this.raised;
    const lane = 20;
    this.cast('run', 0, 0, lane, -Math.PI / 2);
    this.settle(V(-16, 0, 0));
    h.rate = 1.7;
    let t = this.over;
    g.sfx('whoosh', 0.7, 0.7);
    g.sfx('pulse', 0.8);
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const x = lerp(-11.5, -9, up) + pace * t;
      h.root.position.set(x, 0, lane);
      h.smear.value.set(0.2, 0, 0);
      h.update(dt, V(-6, 0, 0));
      // what is at her heels is only a shadow, but it gains on her
      shade.position.x = x - 3.2 + 2 * (t / dur) - 14 * (0.5 / 0.6 - (0.62 / 0.6) * (46 / 95));
      hands[2]!.rotation.z = -TAU * ((late + t / 60) % 1);
      if (Math.random() < dt * 30) g.bits.dust(x - 0.5, 0, lane, 1, 0.8);
      const k = clamp(t / dur);
      this.cam(dt, 0, 2.5, lerp(64, 61, k) - 7 * up, 0, 8.6, 0, 22, 0);
      g.drift.set(-4, 0, 0);
      g.aim(0, 0, 12);
    }
    this.over = Math.max(0, t - dur);
  }

  /** There is a notice. It is for other people. */
  private *lobby(beats: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('officeside', 13);
    for (const c of [U.uHorizon, U.uZenith, U.uSunGlow]) c.value.set(0.96, 0.94, 0.88);
    U.uFog.value.set(0.012, 1.5, 0.95, 0);
    U.uSunDir.value.set(0.34, 0.5, 0.8).normalize();
    this.prop('lobby', 0.5);
    const l = this.prop('lobby_l', 0.5);
    const r = this.prop('lobby_r', 0.5);
    l.position.x = -1.08;
    r.position.x = 1.08;
    const notice = this.prop('norun', 0.5);
    for (const [n, x, z, ry] of [['p3', -5.3, -2.6, 0.5], ['p4', 5.4, -3.2, 0.2], ['p7', 6.3, -2.7, -0.5]] as const) {
      const m = this.prop(n, 0.4, 0.3);
      m.position.set(x, 0, z);
      m.rotation.y = ry;
    }
    const dur = beats * BEAT;
    const hit = 0.42 * dur;
    const pace = 12.5;
    this.cast('shove', 0, 0, 4);
    this.settle(V(0, 0, 13));
    h.seek(0);
    h.rate = 0.652 / dur;
    let t = this.over;
    let open = false;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const u = t - hit;
      const up = this.raised;
      if (u > 0 && !open) {
        open = true;
        g.sfx('door', 1, 1.1);
        g.sfx('hiss', 0.5, 1.3);
        g.juice.shake(0.7);
        g.juice.burst(0.6, 7);
      }
      const swing = u > 0 ? 1.72 * easeOut(clamp(u / 0.16), 2.4) - 0.1 * Math.sin(clamp((u - 0.16) / 0.2) * Math.PI) : 0;
      l.rotation.y = swing;
      r.rotation.y = -swing * 0.96;
      // over it goes, and everything it says with it
      const fall = clamp((u - 0.05) / 0.3);
      notice.position.set(1.62 - 0.5 * up + 0.5 * fall, 0, -2.0 - 0.6 * fall);
      notice.rotation.set(-1.45 * easeIn(fall, 1.8), 0.5 * fall, -0.3 * fall);
      h.root.position.set(-0.12, 0, 0.62 - pace * u);
      h.smear.value.set(0, 0, 0.3);
      h.update(dt, V(0, 0, 13));
      const k = clamp(t / dur);
      this.cam(dt, 0.55, 0.92, -5.2 - 0.5 * up, -0.02, lerp(1.3, 1.5, k) - 0.1 * up, 0, 52, -0.07 + 0.05 * k, 0.08);
      g.drift.set(0, 0, -6);
      g.aim(0, 0, -2);
    }
    this.over = Math.max(0, t - dur);
    g.juice.flash(1, 6);
  }

  // ---------------------------------------------------------------- nine o'clock

  /** What the time clock sees of her, past everybody else's desks. Nobody looks up. */
  private *dive(beats: number): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('officeside', 15);
    g.deaf = 0.35;
    for (const c of [U.uHorizon, U.uZenith, U.uSunGlow]) c.value.set(0.96, 0.94, 0.88);
    U.uFog.value.set(0.014, 1.5, 0.95, 0);
    U.uSunDir.value.set(0.6, 0.52, -0.6).normalize();
    const rng = new Rng(g.day * 13 + 1);
    for (const side of [1, -1]) {
      for (let i = 0; i < 4; i++) {
        // her own floor, and the same again across the aisle. No sun would ever get in under that ceiling
        const half = this.prop('s_own', 0.5);
        half.layers.disable(CAST_LAYER);
        half.rotation.y = side > 0 ? Math.PI : 0;
        half.position.set(side * 1.17, 0, 6 + 12 * i);
      }
      for (let z = 3; z < 36; z += 4) {
        this.prop(rng.chance(0.5) ? 'pod_a' : 'pod_b', 0.4, 0.12).position.set(side * 3.9, 0, z);
        for (const d of [-1.12, 1.12]) {
          const m = this.prop(rng.pick(SITTING), rng.next(), 0.35);
          m.position.set(side * 3.9 + rng.range(-0.8, 0.8), 0.04, z + d);
          m.rotation.y = d > 0 ? 0 : Math.PI;
        }
      }
    }
    const card = this.prop('card', 1);
    card.matrixAutoUpdate = false;
    const dur = beats * BEAT;
    const air = 0.5;
    const leap = dur - air;
    const pace = 12.5;
    const up = this.raised;
    // a narrow page needs more room for the arm
    const [far, near] = [5.4, 1.35 + 0.3 * up];
    this.cast('run', 0, 0, far + pace * leap);
    this.settle(V(0, 0, 14));
    h.rate = 1.6;
    let t = 0;
    let off = false;
    let ticks = 0;
    let steps = 0;
    g.sfx('whoosh', 0.6, 0.8);
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      // nothing else to be heard
      if (t >= ticks * BEAT) g.sfx('clock', 2, ticks++ % 2 ? 1 : 1.12);
      if (t >= steps * 0.167 && t < leap) g.sfx('step', 1, steps++ % 2 ? 1 : 0.94);
      const k = clamp((t - leap) / air);
      // quick, then hanging in the air, then quick
      const z = k > 0 ? lerp(far, near, k + 0.09 * Math.sin(k * TAU)) : far + pace * (leap - t);
      if (k > 0 && !off) {
        off = true;
        h.play('reach', 22, true);
        h.rate = 0.9;
        g.sfx('jump', 1, 0.95);
        g.sfx('pulse');
        g.bits.sheets(-1.6, 1, z + 1, 7, 2.4, -3);
        g.bits.sheets(1.6, 1, z + 2, 7, 2.4, -3);
      }
      const y = 0.55 * Math.sin(Math.PI * 0.85 * k);
      h.root.position.set(0, y, z);
      h.smear.value.set(0, 0, 0.35);
      h.update(dt, V(0, -3 * k, 14));
      card.matrix.multiplyMatrices(h.handR.matrixWorld, HELD);
      const e = clamp(t / dur);
      this.cam(dt, 0.45, 1.05, 0, -(0.26 + 0.2 * up) * e * e, lerp(1.2, y + 1.12, e) - 0.1 * up, z, 56, lerp(-0.09, 0.05, e), 0.05);
      g.drift.set(0, 0, -10);
      g.aim(0, 0, 6);
    }
  }

  *punch(): Script {
    const g = this.g;
    const spare = Math.max(0, g.left);
    yield* this.dive(g.day > 1 ? 2 : 3);
    this.stage('clockin', 3.4);
    this.prop('punch', 0.4);
    const arm = this.arm();
    const card = this.prop('card', 1, 0, arm.root);
    card.rotation.set(-Math.PI / 2, 0, 0);
    // across the whole width of the wall, from somewhere that is not in the picture
    const from = V(-3.6, -0.75, 0.75);
    const back = V(-2.3 + 1.15 * this.raised, -0.42, 0.5);
    const slot = V(-0.02, -0.055, 0.15);
    g.sfx('whoosh', 1, 0.7);
    g.hud.clock(spare, false);
    let t = 0;
    let done = false;
    while (t < 0.62) {
      const dt = yield;
      t += dt;
      // she is already on her way
      const k = clamp(t / 0.28);
      const e = easeIn(k, 2);
      const wob = Math.sin(t * 60) * 0.03 * (1 - k);
      const tip = back.clone().lerp(slot, e);
      tip.y += Math.sin(e * Math.PI) * 0.16 + wob;
      arm.reach(from, tip, -0.9);
      card.position.copy(arm.hand.position).add(V(0, 0, -0.2));
      if (k >= 1 && !done) {
        done = true;
        // that was that
        g.juice.late = 0;
        g.sfx('beep');
        g.sfx('stamp');
        g.sfx('go', 0.8);
        g.audio.section('wake');
        g.juice.shake(0.9);
        g.juice.burst(0.8, 4);
        g.juice.hitstop(0.06);
      }
      this.cam(dt, lerp(-0.45, 0.12, e), lerp(0.16, 0.08, e), lerp(2.5, 1.35, e), lerp(-0.5, -0.12, e), 0.02 - 0.06 * this.raised, 0, 50, 0.09);
      g.drift.set(12 * (1 - k) * k, 0, -8 * (1 - k));
    }
    const bonus = Math.round(spare * 100) * g.day;
    g.scoreV += bonus;
    g.saveBest();
    g.days.push({ day: g.day, spare });
    g.hud.onTime(g.days, spare, bonus, g.scoreV);
    g.skip = false;
    t = 0;
    while (t < 1.9 && !g.skip) {
      const dt = yield;
      t += dt;
      this.cam(dt, 0.12 - t * 0.02, 0.08, 1.35 - t * 0.05, -0.12, 0.02 - 0.06 * this.raised, 0, 50, 0.09);
      g.drift.set(0, 0, 0);
    }
    g.hud.clear();
  }

  // ---------------------------------------------------------------- late

  *late(): Script {
    const g = this.g;
    const p = g.player;
    const h = g.hero;
    g.left = 0;
    g.lateFor = 0;
    g.hud.clock(0, false);
    g.hud.hint(null);
    const better = g.saveBest();
    g.days.push({ day: g.day, spare: null });
    const short = Math.ceil(g.level.length - p.s);
    const where = `Day ${g.day} ended ${g.zone.id === 'office' ? `${short} m from the time clock` : g.zone.place}.`;
    g.audio.section('late');
    g.sfx('late');
    g.juice.slowmo(0.22, 0.7, 2);
    g.juice.burst(0.8, 1.6);
    g.staged = true;
    const y0 = g.zone.ground(p.s);
    const riding = g.zone.id === 'bike';
    h.play('fall', 14, true);
    h.rate = 0.9;
    const z0 = -p.s;
    const side = !!g.zone.side;
    let v = p.speed;
    const over = side ? 0 : g.rig.glide(0, 0, p.s, v);
    const x0 = side ? h.root.position.x : p.x;
    let shown = false;
    const { position: start, quaternion: facing, fov } = g.rig.cam.clone();
    const wall = g.scatter();
    // on a roof she comes to a stop before the end of it
    const drag = Math.max(2.6, v / Math.max(0.5, g.brink() - 0.7));
    // time is up, so what was left of it goes; and what hangs over her makes room for the words
    const ticks = g.level.pickups.filter((q) => !q.taken && Math.abs(q.s - p.s) < 40).map(({ prop }) => ({ prop, scale: prop.scale }));
    const signs = side ? g.level.obstacles.flatMap((o) => (o.kind.way === 'slide' && Math.abs(o.s - p.s) < 16 ? o.props.filter((q) => q.y > 3) : [])).map((prop) => ({ prop, y: prop.y })) : [];
    const { wide } = layout(g.rig.aspect);
    // on the bus and the train, keep to the middle of the aisle and under the handrails
    const low = g.zone.limitX < 3;
    const cx = !low ? x0 + 0.9 : x0 < -0.3 ? -0.4 : 0.4;
    const cy = low ? 1.7 : Math.min(g.zone.limitY, 2.05);
    // from wherever it is by then, round her rather than through her
    const from = V(start.x - x0, 0, start.z - z0 + over);
    const turn = Math.atan2(from.x, from.z);
    const off = from.length();
    for (;;) {
      const dt = yield;
      g.lateFor += dt;
      const t = g.lateFor;
      v *= Math.exp(-drag * g.gdt);
      g.recoil(dt);
      p.s = Math.min(p.s + v * g.gdt, wall);
      if (p.s >= wall) v = 0;
      g.tumble(g.gdt);
      for (const { prop, scale } of ticks) {
        prop.scale = scale * (1 - smooth(0, 0.22, t));
        prop.hidden = t > 0.22;
      }
      for (const { prop, y } of signs) prop.y = y + 3.4 * easeInOut(clamp((t - 0.1) / 0.8));
      p.y = Math.max(p.terrain?.floor(p.s, p.y + 0.3) ?? 0, p.y - g.gdt * 4);
      h.root.position.set(x0, g.zone.ground(p.s) + g.hop, -p.s);
      h.body.rotation.x *= Math.exp(-6 * dt);
      h.body.rotation.z = riding ? Math.min(1.2, h.body.rotation.z + dt * 2) : h.body.rotation.z * Math.exp(-6 * dt);
      h.smear.value.multiplyScalar(Math.exp(-5 * dt));
      h.update(g.gdt, V(0, 0, v));
      if (t < 0.7 && Math.random() < 0.5) g.bits.dust(x0, y0, -p.s, 1, 1, v);
      if (side) g.pan(p.s);
      else g.stage.update(p.s, 14, g.zone.ahead);
      U.uBend.value.w = -p.s;
      const k = easeInOut(clamp(t / 1.5));
      const hy = g.zone.ground(p.s);
      // from the side it stays there, and goes in to where the words and the card leave room for her
      if (side) g.rig.side(dt, { dt: g.gdt, s: p.s, y: p.y, speed: v, rush: 0, ground: g.zone.ground, close: k, near: this.raised ? { off: 5, eye: 0.7, at: 0.5, foot: 0.44 } : { off: 130 / wide, eye: 0.7, at: 0.465 + 0.05 * Math.min(0, g.rig.aspect - 1.78), foot: 0.17 } });
      else {
        const on = g.rig.glide(dt, g.gdt, p.s, v);
        const round = lerp(turn, Math.atan2(cx - x0, 2.6), k);
        const away = lerp(off, Math.hypot(cx - x0, 2.6), k);
        this.cam(dt, x0 + Math.sin(round) * away, lerp(start.y, hy + cy, k), Math.cos(round) * away - p.s - on, x0, hy + 0.35 - 0.41 * this.raised, -p.s - 0.2, 52, -0.1);
        g.rig.ease(k, facing, fov);
      }
      g.drift.set(0, 0, -v * 0.5);
      g.juice.late = smooth(0, 1.2, t) * 0.82;
      if (t > 0.45 && !shown) {
        shown = true;
        g.sfx('stamp');
        // from further off it takes more for the page to feel it
        g.juice.shake(side ? 1.2 : 0.8);
        g.hud.late({ days: g.days, day: g.day, dist: g.dist, score: g.scoreV, best: g.best.score, better, where });
      }
    }
  }
}
