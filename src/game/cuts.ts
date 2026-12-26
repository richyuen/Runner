import * as THREE from 'three';
import { BEAT } from '../audio/score';
import { clamp, easeIn, easeInOut, easeOut, lerp, Rng, smooth, TAU } from '../core/math';
import { InkMaterial } from '../render/InkMaterial';
import { CAST_LAYER, FX, SUN_SPAN } from '../render/Pipeline';
import { U } from '../render/uniforms';
import { TITLE, titleScenery } from '../world/scenery';
import type { Game, Script } from './Game';
import { layout } from './side';
import type { ZoneId } from './zones';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FORWARD = V(0, 0, -1);

interface Lead {
  until: number;
  /** Relative to the runner; right, up, behind. */
  pos: [number, number, number];
  to?: [number, number, number];
  look: [number, number, number];
  fov: number;
  roll?: number;
  /** Measured from her head instead, for getting right up to her. */
  close?: boolean;
}

/** Quick angles over the clear run-in of a zone, before the camera drops in behind her. */
const LEADS: Partial<Record<ZoneId, Lead[]>> = {
  bike: [
    { until: 0.3, pos: [-0.95, 0.42, -1.3], look: [0, 0.42, -0.3], fov: 52, roll: -0.1 },
    { until: 0.66, pos: [0.9, 0.7, -2.7], to: [0.7, 0.9, -2.1], look: [0, 1.05, 0], fov: 60, roll: 0.1 },
  ],
  bus: [{ until: 0.4, pos: [0.27, 0.03, -1.0], to: [0.17, 0.05, -0.66], look: [0.02, 0.1, 0], fov: 44, roll: -0.14, close: true }],
  train: [{ until: 0.4, pos: [-0.3, 0.02, -1.0], to: [-0.2, 0.04, -0.66], look: [-0.02, 0.1, 0], fov: 44, roll: 0.16, close: true }],
};

/** Which side of her those leave free, for the zone's name. */
export const BESIDE: Record<ZoneId, 'left' | 'right'> = { street: 'right', bike: 'right', bus: 'left', station: 'right', train: 'right', office: 'right' };

/** The smash cuts between zones, each a little film of under two seconds. Any key skips. */
export class Cuts {
  readonly set = new THREE.Group();
  private solid: InkMaterial[] = [];
  private pos = V();
  private look = V();
  private eye = V();
  /** By how much the last shot overran its beat, for the next one to make up. */
  private over = 0;

  constructor(private g: Game) {}

  // ---------------------------------------------------------------- stagecraft

  private prop(name: string, seed = 0.31, dark = 0, parent: THREE.Object3D = this.set) {
    const mat = new InkMaterial();
    mat.uniforms.uInst!.value = new THREE.Vector4(seed, 0, dark, 0);
    this.solid.push(mat);
    const m = new THREE.Mesh(this.g.assets.get(name), mat);
    m.layers.enable(CAST_LAYER);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  }

  private strike() {
    this.set.clear();
    for (const m of this.solid) {
      m.dispose();
      m.shadow.dispose();
    }
    this.solid.length = 0;
    this.g.hero.face('plain');
    this.g.hero.hat();
  }

  /** Clear the floor for a staged scene. `span` is how much of it the sun's shadows need to cover. */
  private stage(look: Parameters<Game['look']>[0], span = SUN_SPAN) {
    const g = this.g;
    g.fresh = true;
    FX.span = span;
    g.state = 'cut';
    g.skip = false;
    g.staged = true;
    g.stage.root.visible = g.outside.root.visible = false;
    g.sky.set('clear', false);
    g.bits.clear();
    this.strike();
    g.look(look);
    U.uBend.value.set(0, 0, 8, 0);
    U.uSway.value.set(0, 0, 0);
    g.drift.set(0, 0, 0);
    FX.uFoe.value.set(0.5, 0.52);
    g.hero.root.visible = g.hero.scarf.mesh.visible = false;
    g.hero.root.rotation.set(0, 0, 0);
    g.hero.body.rotation.set(0, 0, 0);
    g.hero.smear.value.set(0, 0, 0);
    g.bike.root.visible = false;
    FX.shutter = 1 / 72;
    g.aim(0, 0, 0);
  }

  private cast(clip: Parameters<Game['hero']['play']>[0], x: number, y: number, z: number, ry = 0) {
    const h = this.g.hero;
    h.root.visible = h.scarf.mesh.visible = true;
    h.root.position.set(x, y, z);
    h.root.rotation.set(0, ry, 0);
    h.rate = 1;
    h.play(clip, 60, true);
    h.snap();
    h.update(0, V());
  }

  private cam(dt: number, px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov: number, roll = 0, near?: number) {
    this.g.rig.shot(dt, this.pos.set(px, py, pz), this.look.set(lx, ly, lz), fov, roll, near);
  }

  /** Upright, the words and the card are at the foot of the page: 1 where what matters has to sit higher up. */
  private get raised() {
    return this.g.rig.upright ? 1 : 0;
  }

  /** Her arm reaching from one point to another: the sleeve stretches, the hand does not. */
  private arm(seed = 1) {
    const root = new THREE.Group();
    this.set.add(root);
    const sleeve = this.prop('sleeve', seed, 0, root);
    const hand = this.prop('hand', seed, 0, root);
    return {
      root,
      hand,
      reach(from: THREE.Vector3, to: THREE.Vector3, twist = 0) {
        const d = to.clone().sub(from);
        const len = Math.max(0.05, d.length() - 0.13);
        root.position.copy(from);
        root.quaternion.setFromUnitVectors(FORWARD, d.normalize());
        root.rotateZ(twist);
        // stretched thin, like chewing gum
        const thin = clamp(1.25 / Math.sqrt(len), 0.5, 1.15);
        sleeve.scale.set(thin, thin, len);
        hand.position.set(0, 0, -len - 0.01);
      },
    };
  }

  // ---------------------------------------------------------------- run-ins

  /** Overrides the chase camera for the first moments of a zone. */
  lead(id: ZoneId, t: number, dt: number): boolean {
    const g = this.g;
    if (g.juice.calm) return false;
    const list = LEADS[id];
    const i = list?.findIndex((l) => t < l.until) ?? -1;
    if (!list || i < 0) return false;
    const l = list[i]!;
    const from = i ? list[i - 1]!.until : 0;
    const k = clamp((t - from) / (l.until - from));
    const p = g.player;
    const o = this.eye.set(p.x, g.zone.ground(p.s), -p.s);
    if (l.close) g.hero.head.getWorldPosition(o);
    const a = l.pos;
    const b = l.to ?? l.pos;
    const down = l.close ? this.raised * 0.1 : 0;
    this.cam(dt, o.x + lerp(a[0], b[0], k), o.y + lerp(a[1], b[1], k), o.z + lerp(a[2], b[2], k), o.x + l.look[0], o.y + l.look[1] - down, o.z + l.look[2], l.fov, l.roll ?? 0, l.close ? 0.05 : undefined);
    return true;
  }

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

  *before(id: ZoneId): Script {
    const g = this.g;
    if (id === 'bus') yield* this.leap();
    else if (id === 'office') {
      yield* this.crowd();
      if (!g.skip) yield* this.climb();
    } else if (id === 'bike') {
      g.juice.whipBy(0.06);
      g.sfx('crank');
    } else if (id === 'station') {
      g.juice.flash(0.9, 6);
      g.sfx('door');
    } else if (id === 'train') yield* this.shut();
    if (id !== 'street') g.sfx('cut');
    this.strike();
    g.hero.root.visible = g.hero.scarf.mesh.visible = true;
    g.hero.root.rotation.set(0, 0, 0);
    g.hero.body.rotation.set(0, 0, 0);
    g.staged = false;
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
      this.cam(dt, lerp(4.3, 3.5, j), lerp(0.8, 1.3, j), z + lerp(3.3, -0.4, j), cx + 1.3, lerp(1.9, 1.4, j), z + lerp(2.6, -1.35, j), lerp(76, 58, easeIn(j, 2)), 0.07 - j * 0.14);
      g.drift.set(0, 0, -30);
      g.aim(0, 0, z - 4);
      g.stage.update(s, 40, 60);
    }
    g.juice.burst(1, 5);
    g.juice.flash(0.9, 7);
    g.juice.shake(0.7);
    g.sfx('door', 1, 0.8);
  }

  /** The doors are closing. The doors are always closing. */
  private *shut(): Script {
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
    this.cast('jump', 0, 0, 3);
    g.hero.rate = 1.15;
    g.sfx('gate');
    let t = 0;
    const dur = 0.56;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = t / dur;
      const gap = lerp(0.8, 0.1, easeIn(k, 2.1));
      R.position.set(gap, 0, 0);
      L.position.set(-gap, 0, -0.065);
      const h = g.hero;
      h.root.position.set(0.05, 0.25 + 0.42 * Math.sin(k * 3), lerp(4.6, -1.1, easeInOut(k * 0.96 + 0.04)));
      // turn sideways and hope
      h.root.rotation.y = Math.PI + lerp(0, 0.95, smooth(0.25, 0.7, k));
      h.body.rotation.x = lerp(0.1, -0.25, k);
      h.smear.value.set(0, 0, 0.5);
      h.update(dt, V(0, 0, 16));
      this.cam(dt, lerp(0.6, 0.3, k), 1.15, lerp(-3.3, -2.9, k), 0, 1.16, 0, 52, -0.1 + k * 0.05);
      g.drift.set(0, 0, 5);
    }
    g.juice.shake(0.8);
    g.juice.burst(0.8, 6);
    g.sfx('slam', 0.9, 0.7);
  }

  /** A wall of black coats, and then it opens. */
  private *crowd(): Script {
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
        // one bar of drums from here to the office
        g.audio.section('rush', Math.min(6, g.day - 1), 16);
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
    g.juice.flash(1, 6);
  }

  // ---------------------------------------------------------------- nine o'clock

  *punch(): Script {
    const g = this.g;
    const spare = Math.max(0, g.left);
    this.stage('clockin', 3.4);
    this.prop('punch', 0.4);
    const arm = this.arm();
    const card = this.prop('card', 1, 0, arm.root);
    card.rotation.set(-Math.PI / 2, 0, 0);
    // across the whole width of the wall, from somewhere that is not in the picture
    const from = V(-3.6, -0.75, 0.75);
    const back = V(-2.3, -0.42, 0.5);
    const slot = V(-0.02, -0.055, 0.15);
    g.sfx('whoosh', 1, 0.7);
    g.hud.clock(spare, false);
    let t = 0;
    let done = false;
    while (t < 0.62) {
      const dt = yield;
      t += dt;
      const k = clamp((t - 0.06) / 0.26);
      const e = easeIn(k, 3);
      const wob = Math.sin(t * 60) * 0.03 * (1 - k);
      const tip = back.clone().lerp(slot, e);
      tip.y += Math.sin(e * Math.PI) * 0.16 + wob;
      arm.reach(from, tip, -0.9);
      card.position.copy(arm.hand.position).add(V(0, 0, -0.2));
      if (k >= 1 && !done) {
        done = true;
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
    const x0 = side ? h.root.position.x : p.x;
    let v = p.speed;
    let shown = false;
    const start = g.rig.cam.position.clone();
    const wall = g.scatter();
    // time is up, so what was left of it goes; and what hangs over her makes room for the words
    const ticks = g.level.pickups.filter((q) => !q.taken && Math.abs(q.s - p.s) < 40).map(({ prop }) => ({ prop, scale: prop.scale }));
    const signs = side ? g.level.obstacles.flatMap((o) => (o.kind.way === 'slide' && Math.abs(o.s - p.s) < 16 ? o.props.filter((q) => q.y > 3) : [])).map((prop) => ({ prop, y: prop.y })) : [];
    const { wide } = layout(g.rig.aspect);
    // on the bus and the train, keep to the middle of the aisle and under the handrails
    const low = g.zone.limitX < 3;
    const cx = !low ? x0 + 0.9 : x0 < -0.3 ? -0.4 : 0.4;
    const cy = low ? 1.7 : Math.min(g.zone.limitY, 2.05);
    for (;;) {
      const dt = yield;
      g.lateFor += dt;
      const t = g.lateFor;
      v *= Math.exp(-2.6 * g.gdt);
      p.s = Math.min(p.s + v * g.gdt, wall);
      if (p.s >= wall) v = 0;
      g.tumble(g.gdt);
      for (const { prop, scale } of ticks) {
        prop.scale = scale * (1 - smooth(0, 0.22, t));
        prop.hidden = t > 0.22;
      }
      for (const { prop, y } of signs) prop.y = y + 3.4 * easeInOut(clamp((t - 0.1) / 0.8));
      p.y = Math.max(p.terrain?.floor(p.s, p.y + 0.3) ?? 0, p.y - g.gdt * 4);
      h.root.position.set(x0, g.zone.ground(p.s) + p.y, -p.s);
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
      if (side) g.rig.side(dt, { s: p.s, y: p.y, speed: v, rush: 0, ground: g.zone.ground, close: k, near: this.raised ? { off: 5, eye: 0.7, at: 0.5, foot: 0.44 } : { off: 130 / wide, eye: 0.7, at: 0.465 + 0.05 * Math.min(0, g.rig.aspect - 1.78), foot: 0.17 } });
      else this.cam(dt, lerp(start.x, cx, k), lerp(start.y, hy + cy, k), lerp(start.z - (z0 + p.s), -p.s + 2.6, k), x0, hy + lerp(1.1, 0.35 - 0.41 * this.raised, k), -p.s - lerp(4, 0.2, k), lerp(78, 52, k), -0.1 * k);
      g.drift.set(0, 0, -v * 0.5);
      g.juice.late = smooth(0, 1.2, t) * 0.82;
      if (t > 0.45 && !shown) {
        shown = true;
        g.sfx('stamp');
        g.juice.shake(0.8);
        g.hud.late({ days: g.days, day: g.day, dist: g.dist, score: g.scoreV, best: g.best.score, better, where });
      }
    }
  }
}
