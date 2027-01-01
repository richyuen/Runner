import * as THREE from 'three';
import { ahead, BASE, type Cat, LIE, mix, moves, type Pose, SIT, STAND, track } from '../actors/Cat';
import { SLOW_BPM } from '../audio/score';
import type { Section } from '../audio/Sound';
import { backOut, clamp, easeIn, easeInOut, easeOut, lerp, Rng, smooth } from '../core/math';
import { CAST_LAYER } from '../render/Pipeline';
import { U } from '../render/uniforms';
import { applyLook, between, LOOKS } from '../world/looks';
import type { Script } from './Game';
import { Relief } from './relief';
import { type Prop, Stagecraft, V } from './stagecraft';

/** A working day goes at less than half the speed of getting to it. */
const SLOW = 60 / SLOW_BPM;
/** Two taps within this many seconds, and it is morning. */
const AGAIN = 0.8;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** Half the height of what she pushes, and how far ahead of her feet it touches the ground. */
const BALL = 1.35;
const AHEAD = 2.15;
/** Metres a second, uphill. */
const UPHILL = 0.6;
/** Where the top of her bed is. */
const BED = 0.47;

/** Out of sight, but in the way of the light. */
const unseen = (p: Prop) => {
  p.layers.set(CAST_LAYER);
  return p;
};
/** In sight, and the light goes straight through. */
const airy = (p: Prop) => {
  p.layers.disable(CAST_LAYER);
  return p;
};
/** An eye darts about at the speed of a hand-drawn film, and this is the last drawing. */
const drawn = (t: number) => Math.floor(t * 24) / 24;
/** Up and down again, once, from `at` on: for an ear that hears something, and for an eyelid. */
const twitch = (t: number, at: number, long = 0.2) => (t <= at || t >= at + long ? 0 : 0.5 - 0.5 * Math.cos(((t - at) / long) * Math.PI * 2));
interface Spot {
  x: number;
  z: number;
  way: number;
}
/**
 * One paw on its way: down at these times and up again at those, and as long as it is down it does not move, whatever the rest of the cat is doing.
 * Where it goes is half way between where `over` has the cat when it comes down and when it goes up, unless there is a spot for it. The last time it stays.
 */
function tread(over: (t: number) => Spot, rest: readonly number[], downs: readonly (readonly [number, number?, Spot?])[]) {
  const prints = downs.map(([a, b, there]) => {
    if (there) return there;
    const o = over(b === undefined ? 99 : (a + b) / 2);
    const [s, c] = [Math.sin(o.way), Math.cos(o.way)];
    return { x: o.x + s * rest[0]! - c * rest[2]!, z: o.z + c * rest[0]! + s * rest[2]!, way: o.way };
  });
  /** How long it takes to get hold of something from nowhere, and to let go of it again. */
  const [fetch, loose] = [0.14, 0.12];
  return (t: number, paw: Cat['paws'][number], on: Relief) => {
    let i = downs.length - 1;
    while (i >= 0 && t < downs[i]![0]) i--;
    const here = prints[i];
    const next = prints[i + 1];
    const left = downs[i]?.[1] ?? 1e3;
    if (here && t <= left) {
      paw.at.set(here.x, on.at(here.x, here.z), here.z);
      paw.way = here.way;
      paw.droop = 0;
      return;
    }
    if (!next) return;
    const down = downs[i + 1]![0];
    // from nowhere, or off to somewhere else altogether: then it is up to the rest of the cat where its paws are, until the ground comes up
    const leap = !here || !!downs[i]![2];
    const from = here ? V(here.x, on.at(here.x, here.z), here.z) : paw.at.clone();
    if (here && leap) {
      const k = smooth(left, left + loose, t);
      from.lerp(paw.at, k);
      paw.droop *= k;
    }
    const u = clamp(leap ? 1 - (down - t) / fetch : (t - left) / (down - left));
    // it comes straight down at the end
    const k = smooth(0, leap ? 1 : 0.9, u);
    const high = leap ? 0 : 0.032 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.pow(u, 0.85)));
    paw.at.set(lerp(from.x, next.x, k), lerp(from.y, on.at(next.x, next.z), k) + high, lerp(from.z, next.z, k));
    paw.way = lerp(leap ? paw.way : here.way, next.way, k);
    paw.droop = leap ? paw.droop * (1 - k) : 0.8 * Math.sin(Math.PI * Math.pow(u, 0.85)) ** 2;
  };
}
/** Once `at` has come, and only once. */
const cue = (at: number, go: () => void) => {
  let done = false;
  return (t: number) => {
    if (done || t < at) return;
    done = true;
    go();
  };
};

/**
 * From the time clock to the next alarm: what the day was like, the way home, and who is there.
 * The first time it is the whole story. After that it is a few pages of it, never the same two evenings running.
 */
export class Evening extends Stagecraft {
  private playing: Section = 'none';
  private tapped = -9;
  private enough = false;
  /** What the cat does to her blanket: the same lines every night, but never quite in the same place. */
  private folds: THREE.BufferGeometry | null = null;

  private readonly scenes: Record<string, () => Script> = {
    desk: () => this.desk(), bar: () => this.bar(), summit: () => this.summit(), lens: () => this.lens(), palm: () => this.palm(), tumble: () => this.tumble(), range: () => this.range(),
    clock: () => this.clock(), train: () => this.train(), street: () => this.street(),
    door: () => this.door(), bed: () => this.bed(), cat: () => this.cat(), paw: () => this.paw(), room: () => this.room(), sleep: () => this.sleep(),
  };
  /** One thing about the day, one about the way home, one about home, and the light goes out. */
  private readonly pages = ['bar door sleep', 'train bed cat sleep', 'street paw room sleep', 'summit lens palm tumble sleep', 'clock street sleep', 'range train room sleep'];

  // ---------------------------------------------------------------- the running order

  /** `which`: how many evenings there have been already, or the names of some scenes. Returns false if there was nothing to see. */
  *play(which: number | string): Generator<void, boolean, number> {
    const g = this.g;
    // all this comes after everything else, and on a slow line it may not be here yet: then there is only tomorrow
    if (!g.cat || !['bed', 'boss', 'face_smile'].every((n) => g.assets.has(n))) return false;
    this.over = 0;
    this.playing = 'none';
    this.enough = false;
    this.tapped = -9;
    const names = which === 0 ? Object.keys(this.scenes) : (typeof which === 'string' ? which : this.pages[(which - 1) % this.pages.length]!).split(' ');
    g.hud.evening(true);
    g.hud.pass(true);
    const began = U.uTime.value;
    for (const n of names) {
      yield* this.scenes[n]!();
      if (U.uTime.value - began > 4.5) g.hud.pass(false);
      if (this.enough) break;
    }
    g.hud.evening(false);
    this.strike();
    this.over = 0;
    return true;
  }

  /** Houses that bend are drawn like nothing else in the game, and the first time takes a tenth of a second: see to that before the curtain goes up. (Her sleeve will do. There are no houses yet.) */
  warm() {
    this.stage('night');
    this.prop('sleeve', 0.5, 0, this.set, { crowd: true });
    // off the list of what goes when the scene does: as long as somebody has a use for it, it is there next time
    this.solid.pop();
    this.cam(0, 0, 1, 5, 0, 0, 0, 30);
  }

  /** One shot, so many beats of it. First what time it is, and then how far from home, 5 being the office. */
  private *shot(beats: number, [from, to]: [number, number], [far, near]: [number, number], each: (t: number, dt: number, k: number) => void): Script {
    const g = this.g;
    const dur = beats * SLOW;
    let t = this.over;
    while (t < dur && !g.skip) {
      const dt = yield;
      t += dt;
      const k = clamp(t / dur);
      g.hud.hour(lerp(from, to, k));
      const way = lerp(far, near, k);
      const leg = Math.min(4, Math.floor(way));
      g.hud.progress(leg, way - leg);
      each(t, dt, k);
    }
    this.over = g.skip ? 0 : t - dur;
    if (!g.skip) return;
    if (U.uTime.value - this.tapped < AGAIN) this.enough = true;
    this.tapped = U.uTime.value;
  }

  /** `from`: where this scene comes in, in sixteenths, if it is not already playing. */
  private music(s: Section, from = 0) {
    if (s === this.playing) return;
    this.playing = s;
    this.g.audio.section(s, 0, from);
  }

  /** Flat on the ground, or where the ground would be. */
  private slab(name: string, dark: number, wide: number, deep: number, x: number, z: number) {
    const f = this.prop(name, 0.5, dark);
    f.scale.set(wide, 0.1, deep);
    f.position.set(x, -0.05, z);
    return f;
  }

  /** Let her scarf hang for a while before the curtain goes up. */
  private settle(wind = V()) {
    for (let i = 0; i < 40; i++) this.g.hero.update(1 / 60, wind);
  }

  // ---------------------------------------------------------------- work

  /** Nine o'clock and one second. */
  private *desk(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('desk', 5);
    this.music('grind');
    g.sfx('cut', 0.7);
    for (let row = 0; row < 4; row++) {
      const z = -2.3 * row;
      const dark = 0.12 + row * 0.1;
      this.prop('desk', 0.2 + row * 0.1, dark).position.z = z;
      for (let i = -3; i <= 5; i++) {
        if (!row && !i) continue;
        const p = this.prop((i + row) % 2 ? 'desk1' : 'desk2', 0.1 + ((i + 4) * 0.11 + row * 0.3) % 0.8, dark);
        p.position.set(i * 1.25, 0, z - 0.52);
        p.rotation.y = Math.PI + Math.sin(i * 7 + row) * 0.06;
      }
      for (let i = -3; i <= 5; i++) {
        if (!row && i === -1) continue;
        const s = airy(this.prop('cube', 0.4));
        s.scale.set(0.5, 0.33, 0.03);
        s.position.set(i * 1.25, 1.0, z + 0.24);
      }
    }
    this.cast('type', 0, 0, -0.52, Math.PI);
    h.wear(false);
    this.settle();
    let taps = 0;
    yield* this.shot(1.5, [9, 11.6], [5, 5], (t, dt) => {
      h.rate = 1 + t * 0.9;
      h.update(dt, V());
      if (t * 11 > taps) {
        taps++;
        if (taps % 5) g.sfx('type', 0.7, 0.9 + (taps % 3) * 0.1);
      }
      // past the back of her screen, and nearer all the time
      const d = g.rig.back(34, 0.72, 0.86) - t * 0.06;
      this.cam(dt, 0.04 - d * 0.47, 1.12, -0.5 + d * 0.88, 0.04, 1.06, -0.5, 34, 0, 0.1);
    });
  }

  /** So much done, and so much still to do. And then it turns out how steep it is. */
  private *bar(): Script {
    const g = this.g;
    this.stage('screen', 16);
    this.music('grind', 6);
    const [LONG, PIVOT, SLOPE] = [64, 9, rad(28)];
    const slope = new THREE.Group();
    this.set.add(slope);
    this.prop('hill', 0.5, 0, slope).position.x = -PIVOT;
    const rest = this.prop('bar_rest', 0.5, 0, slope);
    rest.position.y = 0.14;
    const push = this.pusher(slope);
    const fov = 30;
    const [far, near] = [g.rig.back(fov, LONG / (g.rig.upright ? 0.84 : 0.58)), g.rig.back(fov, 5.4, 5.6)];
    const roll = cue(1.5, () => g.sfx('roll', 0.9));
    let taps = 0;
    yield* this.shot(3.25, [11.6, 15], [5, 5], (t, dt) => {
      // it comes on in fits and starts, like everything that runs on a computer
      const done = 0.47 + 0.34 * easeOut(clamp(t / 0.8), 1.5) + 0.006 * Math.floor(t * 9);
      rest.scale.set(LONG * (1 - done), 1.03, 1.03);
      rest.position.x = LONG * done - PIVOT;
      if (t < 0.8 && t * 12 > taps) {
        taps++;
        if (taps % 4) g.sfx('type', 0.5, 0.9 + (taps % 3) * 0.1);
      }
      const k = clamp((t - 0.72) / 1.45);
      const e = k * k * (3 - 2 * k);
      applyLook(between(LOOKS.screen, LOOKS.hill, smooth(0.35, 1, k)));
      const d = far * Math.pow(near / far, e);
      slope.rotation.z = SLOPE * smooth(0.4, 1, k);
      // a speck of dust on the screen, and then it is not
      push.show(k > 0.3);
      push.grow(smooth(0.3, 0.62, k));
      push.at(-2.3 + Math.max(0, t - 1.2) * UPHILL, dt, slope.rotation.z);
      // everything else moves out of the way as fast as she gets nearer
      const q = (d - near) / (far - near);
      const [x, y] = [lerp(push.middle.x, LONG / 2 - PIVOT, q), lerp(push.middle.y, -4.5, q)];
      this.cam(dt, x, y, 5 + d, x, y, 5, fov);
      roll(t);
    });
  }

  /** Her, and what she has to get up there. Measured along a slope that starts in the middle of `on`. */
  private pusher(on: THREE.Object3D, z = 3.9) {
    const h = this.g.hero;
    const ball = new THREE.Group();
    on.add(ball);
    const paper = this.prop('ball', 0.4, 0, ball);
    paper.scale.setScalar(BALL);
    this.cast('push', 0, 0, z);
    const turn = new THREE.Euler(0, -Math.PI / 2, 0, 'ZYX');
    const middle = V();
    let size = 1;
    const up = (s: number, off: number, steep: number, out: THREE.Vector3) => out.set(Math.cos(steep) * s - Math.sin(steep) * off, Math.sin(steep) * s + Math.cos(steep) * off, z);
    return {
      ball,
      middle,
      show(v: boolean) {
        ball.visible = h.root.visible = h.scarf.mesh.visible = v;
      },
      grow(k: number) {
        size = Math.max(k, 1e-3);
        ball.scale.setScalar(size);
        h.root.scale.setScalar(size);
      },
      /** Where the ball is, `s` metres up. */
      roll(s: number, steep: number) {
        // (a slope that turns takes the ball along with it)
        if (on.rotation.z) ball.position.set(s, BALL * 0.985 * size, z);
        else up(s, BALL * 0.985 * size, steep, ball.position);
        paper.rotation.z = -s / BALL;
      },
      /** Both of them, she `s` metres up a slope of so many radians. */
      at(s: number, dt: number, steep: number) {
        turn.z = steep;
        h.root.quaternion.setFromEuler(turn);
        up(s, 0, steep, h.root.position).z += 0.35;
        h.update(dt, V(-0.6, 0, 0.3));
        this.roll(s + AHEAD * size, steep);
        up(s + 1.3, 1.05, steep, middle);
      },
    };
  }

  /** Nearly there, and somebody has been waiting. */
  private *summit(): Script {
    const g = this.g;
    this.stage('hill', 9);
    this.music('grind', 19);
    this.prop('summit', 0.5);
    const boss = this.prop('boss', 0.66);
    boss.position.set(1.5, 0.05, 3.6);
    boss.rotation.y = Math.PI / 2;
    const push = this.pusher(this.set);
    const up = g.rig.upright;
    yield* this.shot(2.75, [15, 17.4], [5, 5], (t, dt) => {
      push.at(-4.15 + t * UPHILL, dt, rad(30));
      // his shoes first
      const e = easeInOut(clamp((t - 0.7) / 0.7));
      const [x, y] = [lerp(up ? -2.5 : -1.5, up ? -0.9 : -0.7, e), lerp(up ? -0.5 : -0.7, 0.35, e)];
      const d = g.rig.back(32, lerp(up ? 3.3 : 5.2, up ? 5.3 : 7, e), lerp(3.3, 5, e)) + 4.1;
      this.cam(dt, x, y, d, x, y, 4.1, 32);
    });
  }

  /** An eye as big as a plate, going over every page. */
  private *lens(): Script {
    const g = this.g;
    this.stage('hill', 3);
    this.music('none');
    const near = this.prop('ball', 0.4);
    near.scale.setScalar(1.5);
    near.position.set(0.1, -1.78, 0.5);
    near.rotation.set(0.5, 0.4, 0);
    const glass = new THREE.Group();
    this.set.add(glass);
    this.prop('lens', 0.5, 0, glass);
    const iris = this.prop('lens_iris', 0.5, 0, glass);
    // down the page, along the line, and then straight at you
    const looks: [number, number, number][] = [[0, -0.02, -0.035], [0.32, -0.15, -0.03], [0.6, 0.13, -0.035], [0.9, 0.0, 0.0]];
    let seen = 0;
    yield* this.shot(1.5, [17.4, 17.9], [5, 5], (t, dt) => {
      const q = drawn(t);
      const i = Math.max(0, looks.findLastIndex((l) => q >= l[0]));
      const [at, x, y] = looks[i]!;
      const [, x0, y0] = looks[Math.max(0, i - 1)]!;
      if (i > seen) {
        seen = i;
        g.sfx('flick', 0.3, 0.6 + i * 0.1);
      }
      const e = easeOut(clamp((q - at) / 0.1), 2);
      iris.position.set(lerp(x0, x, e), lerp(y0, y, e), 0);
      const rise = easeOut(clamp(t / 0.36), 2.4);
      glass.position.set(0.06 + Math.sin(t * 1.3) * 0.015, lerp(-1.2, 0.2, rise), 0);
      glass.rotation.z = lerp(-0.2, 0.05, rise) + Math.sin(t * 2) * 0.01;
      const d = g.rig.back(30, 1.5, 2.05) - t * 0.05;
      this.cam(dt, 0, 0.02, d, 0, 0.02, 0, 30);
    });
  }

  /** No. */
  private *palm(): Script {
    const g = this.g;
    this.stage('impact', 2);
    const rays = airy(this.prop('rays', 0.5));
    const hand = this.prop('palm', 0.5);
    g.sfx('slam', 0.9, 0.8);
    g.sfx('stamp', 0.7, 0.8);
    g.juice.flash(0.9, 9);
    g.juice.burst(0.5, 6);
    g.juice.shake(0.7);
    yield* this.shot(0.75, [17.9, 17.9], [5, 5], (t, dt) => {
      const e = backOut(clamp(t / 0.12), 2.2);
      hand.position.set(lerp(0.55, 0, e), lerp(0.1, 0, e), 0);
      const j = g.juice.calm ? 0 : Math.floor(t * 12);
      rays.position.set(0, 0.03, -0.45);
      rays.scale.setScalar(1.45 + 0.1 * (j % 2));
      rays.rotation.z = (j % 3) * 0.06;
      const d = g.rig.back(30, 0.38, 0.44) - t * 0.02;
      this.cam(dt, 0.02, 0.02, d, 0.02, 0.02, 0, 30, 0, 0.05);
    });
  }

  /** And all of it comes back down. */
  private *tumble(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('hill', 10);
    this.music('grind', 32);
    this.prop('summit', 0.5);
    const push = this.pusher(this.set);
    const steep = rad(30);
    const turn = new THREE.Euler(0, -Math.PI / 2, steep, 'ZYX');
    const [from, hit] = [-5.3, 0.2];
    const up = g.rig.upright;
    const d = g.rig.back(34, up ? 5 : 8, 6);
    const eye = V(-4.1, -1.3, 4.1 + d);
    const struck = cue(0, () => {
      h.play('drop', 30, true);
      h.seek(0.32);
      g.sfx('crash', 0.8, 0.8);
      g.sfx('paper', 1);
      g.juice.shake(0.8);
      g.juice.burst(0.6, 5);
      g.bits.sheets(-3.4, -0.9, 4.6, 30, 3.8, 0, -40);
    });
    yield* this.shot(1.4, [17.9, 18.2], [5, 5], (t, dt) => {
      const a = t - hit;
      struck(a);
      if (a < 0) {
        push.at(from, dt, steep);
        push.roll(from + AHEAD + 1.3 * (1 - easeIn(clamp(t / hit), 2)), steep);
      } else {
        // head over heels, down the way she came
        turn.z = steep + a * 4.4;
        h.root.quaternion.setFromEuler(turn);
        h.root.position.set(Math.cos(steep) * from - a * (up ? 1.2 : 2.9), Math.sin(steep) * from + 0.5 + a * 4.6 - 4.9 * a * a, 4.3 + a * 0.5);
        h.update(dt, V(2, 1, 0));
        // and what was up there comes after her, until there is nothing else to see
        push.roll(from + AHEAD - a * 2.6, steep);
        const c = easeIn(clamp(a / (1.4 * SLOW - hit)), 2.6);
        push.ball.position.lerp(V(eye.x, eye.y, eye.z - 1.72), c);
        push.ball.position.y += Math.abs(Math.sin(a * 7)) * 0.3 * (1 - c);
        push.ball.rotation.z = a * 2.5;
      }
      this.cam(dt, eye.x, eye.y, eye.z, eye.x, eye.y, 4.1, 34);
    });
  }

  /** From here it is easier to see what one is part of. */
  private *range(): Script {
    const g = this.g;
    this.stage('range', 60);
    this.music('grind', 38);
    const rng = new Rng(12);
    const [WIDE, HIGH] = [62, 52];
    const steep = Math.atan2(HIGH, WIDE);
    this.prop('peak_a', 0.5);
    this.slab('cube', 0, 1600, 1600, 0, 0).position.y = -24;
    // shoulder to shoulder, with the mist lying between them
    const peaks: [number, number, number][] = [[-58, -16, 44], [66, -12, 38], [-26, -12, 82], [30, -22, 92], [2, -36, 86], [-72, -20, -16], [74, -18, -18]];
    for (let row = 1; row < 8; row++) for (let i = -4 - row; i <= 4 + row; i++) peaks.push([(i + (row % 2) * 0.5) * 74 + rng.range(-12, 12), -6 - row * 2.2 + rng.range(-9, 7), -row * 62 + rng.range(-12, 12)]);
    peaks.forEach(([x, y, z], i) => {
      const b = i % 2 === 0;
      const p = airy(this.prop(b ? 'peak_b' : 'peak_a', 0.1 + (i % 9) * 0.1));
      p.position.set(x, y, z);
      const k = rng.range(0.9, 1.15);
      p.scale.setScalar(k);
      if (Math.abs(x) > 130 || z < -150) return;
      // and on every one of them, somebody
      const [w, hi] = b ? [48 * k, 46 * k] : [WIDE * k, HIGH * k];
      const q = new THREE.Group();
      q.position.set(x, y + hi, z);
      q.rotation.z = Math.atan2(hi, w);
      this.set.add(q);
      const s = -rng.range(0.1, 0.4) * Math.hypot(w, hi);
      const who = this.prop(i % 2 ? 'push1' : 'push2', 0.3, 0, q);
      who.position.x = s;
      who.rotation.y = -Math.PI / 2;
      const what = this.prop('ball', 0.4, 0, q);
      what.position.set(s + AHEAD, BALL, 0);
      what.scale.setScalar(BALL);
    });
    const top = new THREE.Group();
    top.position.y = HIGH;
    this.set.add(top);
    const push = this.pusher(top, 0);
    const from = -11;
    const [near, far] = [g.rig.back(32, 5, 5), g.rig.back(32, 92, 92)];
    yield* this.shot(2.5, [18.2, 21.5], [5, 5], (t, dt, k) => {
      push.at(from + t * UPHILL, dt, steep);
      g.hero.root.position.y += HIGH;
      const d = near * Math.pow(far / near, easeInOut(clamp((k - 0.06) / 0.86)));
      const q = (d - near) / (far - near);
      const [x, y] = [lerp(push.middle.x, -4, q), lerp(push.middle.y + HIGH, 30, q)];
      this.cam(dt, x, y + 40 * q * q, d, x, y, 0, 32, 0, 0.5);
      g.aim(lerp(push.middle.x, 0, q), lerp(push.middle.y + HIGH, 26, q), 0);
    });
  }

  // ---------------------------------------------------------------- the way home

  /** The same clock. It is in no hurry now, and neither is she. */
  private *clock(): Script {
    const g = this.g;
    this.stage('clockout', 3.4);
    this.music('night');
    this.prop('punch', 0.4);
    const lamp = airy(this.prop('walllamp', 0.4));
    lamp.position.set(0.44, 0.34, 0);
    const bell = unseen(this.prop('mask_bell'));
    bell.scale.set(1.15, 0.8, 1);
    bell.position.set(0.44, -0.03, 1.2);
    const arm = this.arm();
    const card = this.prop('card', 1, 0, arm.root);
    card.rotation.set(-Math.PI / 2, 0, 0);
    const from = V(1.55, -1.2, 1.0);
    const wait = V(0.3, -0.16, 0.5);
    const slot = V(-0.02, -0.055, 0.15);
    const up = g.rig.upright;
    const punched = cue(0.84, () => {
      g.sfx('beep', 0.55, 0.75);
      g.sfx('clock', 0.9, 0.7);
    });
    yield* this.shot(1.75, [21.75, 21.79], [5, 5], (t, dt) => {
      const tip = wait.clone().lerp(slot, easeInOut(clamp((t - 0.15) / 0.69)));
      tip.y += Math.sin(t * 2.2) * 0.008;
      arm.reach(from, tip, 0.7);
      card.position.copy(arm.hand.position).add(V(0, 0, -0.2));
      punched(t);
      const d = g.rig.back(40, up ? 0.86 : 1.5, 0.92);
      const x = up ? 0.14 : 0.24;
      this.cam(dt, x + 0.02, -0.02, d - t * 0.03, x, -0.02, 0, 40);
    });
  }

  /** Fewer of them at every stop, until the only one left is in the glass. */
  private *train(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('nighttrain', 4);
    this.music('night', 7);
    this.prop('carside', 0.5);
    const [her, glass] = [0.1, -0.17];
    this.cast('weary', her, 0.05, -0.5, Math.PI / 2 + 0.4);
    this.settle(V(0, 0, 0.2));
    const twin = h.reflection(0.5);
    this.set.add(twin.root);
    this.solid.push(...twin.mats);
    // whoever gets out first stands first in line
    const crowd = ([
      ['p6', 1.02, -0.92, 2.6], ['p2', -0.66, -0.95, -1.9], ['p4', 0.52, -1.1, -1.4], ['p8', -1.0, -1.2, 1.2], ['p1', 0.78, -1.5, 1.7], ['p5', -0.32, -1.45, 2.8], ['p3', 1.3, -1.35, -1.2], ['p7', -0.86, -1.75, -0.6],
      ['p2', 0.2, -1.8, 0.5], ['p6', -1.25, -0.85, 1.5], ['p1', -0.1, -1.1, -1.7], ['p4', 0.98, -1.95, 0.3], ['p3', -0.5, -1.95, 1.9], ['p8', 0.5, -1.98, -2.4],
    ] as const).map(([n, x, z, ry], i) => {
      const p = this.prop(n, 0.08 + ((i * 0.11) % 0.9), 0.22);
      p.position.set(x, 0.02 * (i % 3), z);
      p.rotation.y = ry;
      return p;
    });
    const left = [14, 9, 5, 2, 0];
    const post = airy(this.prop('cube', 0.3));
    post.scale.set(1.15, 7, 0.3);
    // long enough to look at each of them, and for her rather longer
    const stops = [0.42, 1.0, 1.52, 1.98];
    let gone = 0;
    const d = g.rig.back(30, g.rig.upright ? 2.0 : 3.1, 1.75);
    g.sfx('train', 0.25, 0.8);
    yield* this.shot(3.5, [21.95, 22.6], [4.6, 1.2], (t, dt) => {
      // they get out while there is something in the way
      const i = stops.findLastIndex((s) => t > s - 0.16);
      const w = i < 0 ? 9 : (t - stops[i]!) / 0.32;
      post.position.set(-w * 2.6, 1.5, 0.75);
      if (i >= gone && w > -0.5) {
        gone++;
        g.sfx('whoosh', 0.3, 0.7);
      }
      // not all at once: the post takes them with it as it goes by
      crowd.forEach((p, n) => {
        const out = crowd.length - 1 - n;
        p.visible = out < left[gone]! || (gone > 0 && out < left[gone - 1]! && p.position.x < post.position.x);
      });
      const sway = g.juice.calm ? 0 : Math.sin(t * 2.1) * 0.008 + Math.sin(t * 9) * 0.0015;
      h.root.position.x = her + sway * 2;
      h.update(dt, V(0, 0, 0.2));
      twin.hold(glass, -0.2);
      this.cam(dt, 0, 1.56 + sway, d - t * 0.03, 0, 1.56 + sway, 0, 30);
    });
  }

  /** The houses have been up as long as she has. */
  private *street(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('night', 30);
    this.music('night', 21);
    const row: [string, number, number, number][] = [['night_c', -27.05, -1.33, 0.1], ['night_b', -17.1, -1.3, 0], ['night_eyes', -5.9, -1.33, 0], ['night_a', 4.05, -1.3, 0.12], ['night_b', 15.25, -1.33, 0], ['night_c', 25.2, -1.3, 0.1], ['night_a', 33.9, -1.33, 0.05]];
    for (const [x, z, y] of [[-34, -60, -20], [-20, -74, -8], [-9, -56, -26], [3, -80, -14], [14, -60, -24], [27, -72, -10], [40, -60, -22], [52, -76, -12]] as const) this.prop('night_tower', 0.5, 0.9).position.set(x, y, z);
    const bent = (n: string, x: number, z: number, dark: number) => {
      const p = this.prop(n, 0.5, dark, this.set, { crowd: true });
      // how far the roof of it goes, with everything else going in proportion
      p.material.uniforms.uInst!.value.y = 0.34;
      p.position.set(x, 0, z);
      return p;
    };
    for (const r of row) bent(...r);
    const eyes = (['eye_l', 'eye_r'] as const).map((n) => bent(n, -5.9, -1.33, 0));
    this.prop('nightroad', 0.5, 0.45);
    const lamp = airy(this.prop('nightlamp', 0.5));
    lamp.position.set(-2.9, 0, 0.95);
    const bulb = V(-2.44, 4.9, 1.0);
    const ring = unseen(this.prop('mask_round'));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(1.75);
    const foot = V(-2.3, 0, 0.75);
    const pace = 1.05;
    this.cast('trudge', 0, 0, 0.6, -Math.PI / 2);
    h.root.position.x = -4.9;
    h.snap();
    this.settle(V(0, 0, 0.1));
    h.rate = pace / 0.8;
    const up = g.rig.upright;
    const lid = (k: number) => {
      const mid = 2 * 2.9 + 1.0 + 0.675;
      for (const e of eyes) {
        e.visible = k > 0.02;
        e.scale.y = k;
        e.position.y = mid * (1 - k);
      }
    };
    const opened = cue(1.25, () => g.sfx('flick', 0.6, 0.8));
    yield* this.shot(4.5, [22.95, 23.1], [1.1, 0.25], (t, dt) => {
      const x = -4.9 + t * pace;
      h.root.position.x = x;
      h.update(dt, V(0, 0, 0.1));
      // her shadow goes ahead of her, then under her, then drags behind; the light stays where it is
      const sun = V(bulb.x - x, 4.0, 1.0).normalize();
      U.uSunDir.value.copy(sun);
      ring.position.copy(foot).addScaledVector(sun, 42 / sun.y);
      // one of them wakes up, and then it blinks
      const o = t - 1.25;
      lid(o < 0 ? 0 : o < 0.5 ? easeOut(clamp(o / 0.16), 2) : 1 - 0.95 * Math.max(0, 1 - Math.abs(o - 0.62) / 0.07));
      opened(t);
      const bow = clamp((t - 2.2) / 1.0);
      const after = Math.max(0, t - 3.0);
      const bend = 1.1 * (easeInOut(bow) + 0.06 * Math.sin(after * 7) * Math.exp(-after * 3));
      U.uSway.value.set(bend, 0.16 * bend, 0);
      // nearer, to see who is looking, and then back, to see who else
      const e = easeInOut(clamp(t / 1.5));
      const f = easeInOut(clamp((t - 2.1) / 1.2));
      const d = g.rig.back(30, lerp(lerp(up ? 8 : 20, up ? 7.3 : 15, e), up ? 13 : 34, f), lerp(lerp(12.5, 9.6, e), 21.5, f));
      const cx = lerp(up ? -4.05 : -3.4, up ? -0.8 : 1.5, f);
      const cy = lerp(lerp(5.4, 4.3, e), 9.3, f);
      this.cam(dt, cx, cy - lerp(1.6, 4, f), d, cx, cy, -1, 30, 0, 0.5);
      g.aim(cx, 0, 0);
    });
  }

  // ---------------------------------------------------------------- home

  /** Nothing but a door, and then not even that. */
  private *door(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('doorlight', 7);
    this.music('none');
    // (less than nothing off: it has to be seen in the dark)
    this.prop('homedoor', 0.4, -0.9);
    const leaf = this.prop('homedoor_leaf', 0.4, -0.7);
    leaf.position.x = 0.465;
    this.slab('cube_pale', 0.2, 60, 30, 0, 14.9);
    // what is on the other side is too bright to make out
    const glare = airy(this.prop('cube_light'));
    const back = 1.1;
    // and no light comes past the edges
    for (const [x, y, w, tall] of [[-15.5, 5, 30, 24], [15.5, 5, 30, 24], [0, 14.1, 4, 24]] as const) {
      const wall = unseen(this.prop('cube'));
      wall.scale.set(w, tall, 0.1);
      wall.position.set(x, y, 0);
    }
    this.cast('weary', -0.03, 0, -0.15, Math.PI);
    this.settle();
    g.sfx('key', 0.9);
    const [open, shut] = [0.36, 1.72];
    const turned = cue(open, () => g.sfx('latch', 0.8));
    const closed = cue(shut + 0.2, () => {
      g.sfx('door', 0.5, 0.8);
      g.juice.shake(0.2);
    });
    yield* this.shot(2.6, [23.18, 23.22], [0.15, 0], (t, dt) => {
      const a = easeOut(clamp((t - open) / 0.34), 2.2) * (1 - easeIn(clamp((t - shut) / 0.2), 2));
      leaf.rotation.y = -a * 1.72;
      turned(t);
      closed(t);
      const walk = clamp((t - 0.95) / 0.85);
      if (walk > 0 && h.playing !== 'trudge') h.play('trudge', 9, true);
      h.root.position.z = -0.15 + 0.72 * walk;
      h.root.visible = h.scarf.mesh.visible = glare.visible = a > 0.01;
      h.update(dt, V());
      const d = g.rig.back(28, g.rig.upright ? 2.3 : 5.6, 3.5) - t * 0.05;
      const [cx, cy] = [0.3, 1.25];
      this.cam(dt, cx, cy, d, cx, 1.0, 0, 28);
      // just as big as the doorway, as seen from here
      const far = (d + back) / d;
      const edge = (at: number, eye: number) => eye + (at - eye) * far;
      const [l, r, b, u] = [edge(-0.5, cx), edge(0.5, cx), edge(-0.2, cy), edge(2.09, cy)];
      glare.scale.set(r - l, u - b, 0.02);
      glare.position.set((l + r) / 2, (b + u) / 2, -back);
    });
  }

  /** Her bed, and her on it, or about to be. `x`: how far along. `alone`: there is no floor either, only the shadow of it. */
  private sleeper(x = 0.05, lying = false, alone = true) {
    const h = this.g.hero;
    const bed = this.prop('bed', 0.4);
    if (alone) {
      const dark = airy(this.slab('cube', 0.2, 2.15, 0.95, 0.12, 0));
      dark.scale.y = dark.position.y = 0.002;
    }
    const pillow = this.prop('pillow', 0.5);
    pillow.position.set(x + 0.72, BED - 0.005, 0.02);
    this.cast('topple', x, 0, 0.3, Math.PI);
    h.wear(false, false);
    if (lying) {
      h.seek(1);
      h.snap();
      h.update(0, V());
    }
    return [bed, pillow];
  }

  /** As far as it goes. */
  private *bed(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('void', 4);
    this.music('none');
    this.sleeper();
    const sit = 0.5;
    const down = cue(sit + 0.72, () => {
      g.sfx('land', 0.9, 0.55);
      g.juice.shake(0.16);
    });
    yield* this.shot(2.25, [23.25, 23.3], [0, 0], (t, dt) => {
      h.rate = t < sit ? 0.14 : 1.08;
      h.update(dt, V());
      down(t);
      const d = g.rig.back(28, g.rig.upright ? 2.35 : 4.3, 2.3) - t * 0.06;
      this.cam(dt, 0.05, 1.0, d, 0.05, 0.72 + 0.12 * this.raised, 0, 28);
    });
  }

  /** The cat, fetched and woken up. */
  private puss(parent: THREE.Object3D = this.set) {
    const cat = this.g.cat!;
    cat.fresh();
    parent.add(cat.root);
    return cat;
  }

  /** Somebody wants to know whether she is still alive. */
  private *cat(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('void', 3);
    this.music('home');
    const on = new Relief(this.sleeper(-0.62, true), 0.2, -0.47, 1, 0.45);
    const cat = this.puss();
    const up = g.rig.upright;
    const rose = cue(0.15, () => g.sfx('mew', 0.5));
    const hopped = cue(0.85, () => g.sfx('jump', 0.25, 1.5));

    // from behind the bed on to it, and round to her, all in one go
    const [x, z, way] = [track([[0.8, 0.8], [1.16, 0.71], [1.94, 0.56]]), track([[0.8, -0.6], [1.16, -0.19], [1.94, 0.19]]), track([[0.8, -0.3], [1.16, -0.45], [1.94, -1.1]])];
    const over = (t: number): Spot => ({ x: x(t), z: z(t), way: way(t) });
    // on its hind legs, with its head this far above the edge
    const rear = (by: number, more: Partial<Pose> = {}): Pose => ({
      ...STAND, hips: [-0.05, by - 0.255, 0], chest: [0, by - 0.092, 0], slope: [1.4, 1.3], head: [0.03, by, 0],
      foreL: [0.09, by - 0.13, -0.03, 0.6, 0], foreR: [0.09, by - 0.13, 0.03, 0.6, 0], hindL: [-0.06, by - 0.44, -0.04, 0, 0], hindR: [-0.06, by - 0.44, 0.04, 0, 0], tail: [-1, -0.8, -0.4, 0, 0], ...more,
    });
    const walk: Pose = { ...STAND, hips: [-0.104, 0.196, 0], chest: [0.084, 0.192, 0], head: [0.192, 0.247, 0], look: [0.05, 0.12, 0], tail: [1.15, 1.5, 0.5, 0, 0.3] };
    const body = moves([
      [0.1, rear(-0.17)], [0.28, rear(-0.07)], [0.48, rear(-0.07, { look: [0.25, 0, 0.06] })], [0.62, rear(0.018, { look: [0.3, 0.05, 0.06] })], [0.7, rear(0.018, { look: [0.3, 0.05, 0.1] })],
      // down, and up
      [0.82, rear(-0.035, { look: [0, -0.1, 0], ears: [0.3, 0.3] })],
      [0.96, { ...STAND, hips: [-0.1, -0.02, 0], chest: [0.05, 0.125, 0], slope: [1, 0.75], head: [0.13, 0.22, 0], look: [0, -0.05, 0], foreL: [0.13, 0.05, -0.028, 0.9, 0], foreR: [0.12, 0.06, 0.028, 1, 0], hindL: [-0.15, -0.2, -0.035, 0.6, 0], hindR: [-0.15, -0.2, 0.035, 0.6, 0], tail: [-0.9, -0.9, -0.6, 0, 0], ears: [0.35, 0.35] }],
      [1.06, { ...STAND, hips: [-0.112, 0.17, 0], chest: [0.08, 0.23, 0], slope: [0.3, 0], head: [0.18, 0.285, 0], look: [0, 0.12, 0], foreL: [0.2, 0.08, -0.028, 0.5, 0], foreR: [0.185, 0.09, 0.028, 0.6, 0], hindL: [-0.2, 0.02, -0.035, 0.9, 0], hindR: [-0.2, 0.035, 0.035, 0.9, 0], tail: [-0.3, -0.5, -0.5, 0, 0], ears: [0.3, 0.3] }],
      [1.16, { ...STAND, hips: [-0.1, 0.225, 0], chest: [0.084, 0.172, 0], slope: [-0.3, -0.25], head: [0.185, 0.217, 0], look: [0, 0.2, 0], hindL: [-0.12, 0.07, -0.035, 0.6, 0], hindR: [-0.12, 0.08, 0.035, 0.6, 0], tail: [0.5, 0.1, -0.3, 0, 0], ears: [0.15, 0.15] }],
      [1.28, { ...walk, hips: [-0.075, 0.19, 0], chest: [0.08, 0.168, 0], slope: [-0.12, 0], head: [0.175, 0.213, 0], tail: [1, 0.8, 0.1, 0, 0.1] }],
      [1.46, walk], [1.76, walk],
      // and there it has to have a closer look
      [2.04, { ...walk, hips: [-0.1, 0.198, 0], chest: [0.1, 0.176, 0], slope: [0, -0.1], head: [0.222, 0.196, 0], look: [0.05, 0.3, 0.12], tail: [1.2, 1.5, 0.3, 0.1, 0.5], ears: [-0.1, -0.1] }],
    ]);
    const edge = { x: 0.76, z: -0.445, way: -0.3 };
    const steps = [
      tread(over, walk.foreL, [[0.58, 0.82, { ...edge, x: edge.x + 0.034 }], [1.13, 1.33], [1.52, 1.69], [1.88]]),
      tread(over, walk.foreR, [[0.64, 0.83, { ...edge, x: edge.x - 0.034 }], [1.16, 1.5], [1.69]]),
      tread(over, walk.hindL, [[1.25, 1.43], [1.62, 1.79], [1.98]]),
      tread(over, walk.hindR, [[1.27, 1.6], [1.79]]),
    ];
    // her, but not so much that we only get to see the back of its head
    const look = V(0.02, 0.6, 0.4);
    const at = V();
    yield* this.shot(2.5, [23.35, 23.5], [0, 0], (t, dt) => {
      rose(t);
      hopped(t);
      const p = body(t);
      // it says good evening with its tail, and one ear hears everything
      const sway = Math.sin(t * 5.2) * smooth(1.1, 1.5, t);
      p.tail = [p.tail[0]!, p.tail[1]! + 0.05 * sway, p.tail[2]! + 0.16 * sway, p.tail[3]! + 0.16 * sway, p.tail[4]! + 0.3 * Math.sin(t * 5.2 - 0.9) * smooth(1.1, 1.5, t)];
      p.ears = [p.ears[0]! + 0.5 * twitch(t, 0.36), p.ears[1]! + 0.4 * twitch(t, 0.44)];
      p.lids = [twitch(t, 0.72, 0.16)];
      cat.take(p, at.set(x(t), BED, z(t)), way(t));
      steps.forEach((s, i) => s(t, cat.paws[i]!, on));
      cat.watch(look, 0.75 * smooth(1.25, 1.7, t), p.look[2]!);
      cat.breath = Math.sin(t * 9) * 0.6;
      cat.settle();
      h.update(dt, V());
      const e = easeInOut(clamp((t - 0.7) / 1.2));
      const d = g.rig.back(28, lerp(up ? 1.15 : 1.9, up ? 1.06 : 1.6, e), lerp(1.05, 0.92, e));
      this.cam(dt, up ? 0.26 : 0.22, 1.02, d, lerp(0.28, up ? 0.26 : 0.2, e), 0.68, 0, 28, 0, 0.1);
    });
  }

  /** And it turns out that she is. */
  private *paw(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('void', 1.4);
    this.music('home', 10);
    const roll = -0.66;
    this.cast('topple', 0.05, 0, 0.3, Math.PI);
    h.wear(false, false);
    h.seek(1);
    h.snap();
    h.update(0, V());
    const m = h.onFace(0, 1.47, 0.06, V());
    // she is the one who is lying askew; the rest of the world is level
    const level = new THREE.Group();
    level.position.copy(m);
    level.rotation.z = roll;
    this.set.add(level);
    this.prop('bed', 0.4, 0, level).position.set(0.1, -0.2 - BED, -0.1);
    const pillow = this.prop('pillow', 0.5, 0, level);
    pillow.position.set(0.09, -0.2, 0.035);
    pillow.scale.set(1.3, 1.15, 1);
    const cat = this.puss(level);
    const beat = SLOW / 2;
    const starts = beat;
    const over = starts + beat * 3;
    let pats = 0;
    const purr = cue(over, () => g.sfx('purr', 0.8));
    const up = g.rig.upright;
    const cheek = V();
    // where the camera is, in metres across and up from the middle of her face
    const from = (dt: number, fx: number, fy: number, wide: number, tall: number) => {
      const c = Math.cos(roll);
      const s = Math.sin(roll);
      const [x, y] = [m.x + fx * c - fy * s, m.y + fx * s + fy * c];
      const d = g.rig.back(26, wide, tall);
      this.cam(dt, x, y, m.z + d, x, y, m.z, 26, roll, 0.05);
      return d;
    };
    const close = over + 0.42;
    // how far the paw is from her cheek, 0..1, and how far it goes into it. It thinks about it, and then there is no stopping it
    const pat = [0, 1, 2].map((n) => starts + n * beat);
    const off = track([[0, 0.9], [0.1, 1], [0.24, 0.72], [0.3, 0.74], ...pat.flatMap((at, n): [number, number][] => [[at, 0], ...(n < 2 ? [[at + 0.17, 0], [at + 0.3, 0.6]] as [number, number][] : [])])]);
    const press = track([[0, 0], ...pat.flatMap((at, n): [number, number][] => [[at - 0.01, 0], [at + 0.1, 1], [at + 0.16, 0.95], [at + (n < 2 ? 0.25 : 0.36), n < 2 ? 0 : 0.34]])]);
    const stand = V(0.345, -0.215, 0.13);
    const facing = -Math.PI / 2 + 0.25;
    const glad = (t: number) => smooth(over, over + 0.3, t);
    const shoulder = V();
    const reach = V();
    yield* this.shot(3.75, [23.5, 23.85], [0, 0], (t, dt) => {
      h.update(dt, V());
      const smile = t >= over;
      if (pats < 3 && t >= pat[pats]!) g.sfx('pad', 0.9, 1 + pats++ * 0.08);
      purr(t);
      const warm = smooth(over - 0.1, over + 0.6, t);
      applyLook(between(LOOKS.void, LOOKS.home, 0.6 * warm));
      if (t > close) {
        // over its shoulder, or at least over its ears
        h.face('smile');
        const a = t - close;
        const [fx, fy] = [0.008, up ? -0.02 : 0.008];
        const d = from(dt, fx, fy, (up ? 0.19 : 0.34) - a * 0.01, 0.2 - a * 0.006);
        // half way to the camera and half the size, which looks the same and keeps it clear of the pillow. (Upright there is more of that)
        const part = up ? 0.25 : 0.5;
        const size = part * (up ? 0.8 : 0.75);
        const tilt = 0.02 + 0.15 * smooth(0.2, 0.55, a) - 0.05 * smooth(0.7, 1, a);
        cat.shade(false);
        cat.take({ ...SIT, look: [Math.PI + 0.3 + 2.6, -0.15, tilt], ears: [0.7 * twitch(a, 0.12), 0.8 * twitch(a, 0.62)] }, V(), Math.PI + 0.3).settle();
        cat.root.scale.setScalar(size);
        cat.root.position.set(lerp(fx, up ? 0.048 : 0.1265, part), lerp(fy, up ? -0.15 : -0.105, part) + 0.0006 * Math.sin(t * 9), d * (1 - part)).addScaledVector(cat.head, -size);
        return;
      }
      // it is her other cheek: the one next to the cat
      const [far, deep] = [off(t), press(t)];
      h.face(smile ? 'smile' : 'press', deep, -1);
      level.worldToLocal(h.onFace(-0.044, 1.446, 0.078 - 0.017 * deep, cheek));
      // all of it leans into it, and then it has a look what that has done
      const lean = 1 - far;
      const nod = Math.sin(t * 2.1) * 0.5;
      cat.take({
        ...STAND, hips: [-0.1, 0.192, 0], chest: [0.078 + 0.012 * lean, 0.196 - 0.005 * lean, 0], slope: [0, 0.05], roll: [0, 0.08 * lean],
        head: [0.146 + 0.008 * lean, 0.268 - 0.007 * deep + 0.002 * nod, 0], look: [-0.32 - 0.25 * glad(t), 0.26 + 0.08 * deep, 0.04 * nod - 0.05 * lean + 0.13 * glad(t)],
        tail: [0.9, 1.3, 0.6, 0.2 * Math.sin(t * 4), 0.3 * Math.sin(t * 4 - 0.9)], ears: [0.5 * twitch(t, 0.16) - 0.12 * deep, 0.45 * twitch(t, pat[1]! + 0.2) - 0.12 * deep],
        lids: [Math.max(twitch(t, pat[1]! - 0.2, 0.16), 0.9 * glad(t))],
      }, stand, facing);
      cat.breath = Math.sin(t * 9);
      // the tips of its toes are what touches her. Before that they hang from the wrist
      const paw = cat.paws[0]!;
      shoulder.copy(cat.paws[1]!.at).add(V(0, 0.16, 0.06));
      const to = reach.copy(cheek).add(V(0.052 * far, 0.03 * far - 0.004, 0.02 + 0.016 * far));
      const way = V().copy(to).sub(shoulder).normalize();
      paw.way = Math.atan2(way.x, way.z);
      paw.droop = -Math.asin(way.y) * lean + 1.05 * far - 0.12 * deep;
      paw.heel = lerp(1, 0.15, smooth(0, 0.8, far));
      const toes = V(Math.sin(paw.way) * Math.cos(paw.droop), -Math.sin(paw.droop), Math.cos(paw.way) * Math.cos(paw.droop));
      paw.at.copy(to).addScaledVector(toes, -0.027);
      paw.at.y -= 0.0145 * Math.cos(paw.droop);
      cat.settle();
      from(dt, up ? 0.075 : 0.085, 0.02, (up ? 0.42 : 0.6) - t * 0.01, 0.345 - t * 0.006);
    });
  }

  /** It was a room all along. */
  private *room(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('void', 6);
    this.music('home', 25);
    const walls = airy(this.prop('room', 0.5, 0.96));
    walls.position.set(-0.25, 0, -0.56);
    const table = airy(this.prop('bedside', 0.5, 0.96));
    table.position.set(-1.5, 0, -0.3);
    const on = new Relief([...this.sleeper(0.05, true, false), h.mesh], -0.4, -0.25, 0.7, 0.45);
    h.face('smile');
    const cat = this.puss();
    cat.floor = (x, z) => on.at(x, z);
    // on top of her, which is where it is warm: as heavy as it can make itself, and along the top of her side
    const [facing, at] = [1.2, V(0.05, 0, 0.09)];
    const along = (by: number) => on.at(at.x + Math.sin(facing) * by, at.z + Math.cos(facing) * by);
    at.y = (along(-0.01) + along(0.075) + along(0.155)) / 3 - 0.006;
    // its tail over her hip, and only the end of that is still awake
    const tail = [-0.25, -0.75, 0.3, 0.8, 1.3];
    // where it has its hind feet they stay, and the rest of it comes down in front of them
    const low: Pose = { ...ahead(LIE, 0.075), hindL: SIT.hindL, hindR: SIT.hindR, tail };
    const body = moves([
      [0.1, { ...SIT, look: [1.05, 0.06, 0], tail }],
      // the light is somebody's idea of a joke
      [0.42, { ...SIT, head: [0.088, 0.268, 0], look: [0.95, 0.16, 0.06], lids: [0.75], ears: [0.3, 0.3], tail }],
      [0.62, { ...SIT, head: [0.094, 0.268, 0], look: [0.6, 0.2, 0.04], lids: [0.2], tail }],
      [0.9, { ...mix(SIT, low, 0.55), look: [0.35, 0.25, 0], roll: [0.1, 0], tail }],
      [1.14, { ...low, hips: [-0.017, 0.05, 0], chest: [0.151, 0.056, 0], head: [0.231, 0.128, 0], look: [0.3, 0.25, 0], roll: [-0.05, 0] }],
      [1.32, { ...low, head: [0.233, 0.138, 0], look: [0.35, 0.12, 0.05], lids: [0] }],
      [1.6, { ...low, head: [0.233, 0.132, 0], look: [0.4, 0.2, 0.12], lids: [0.9] }],
    ]);
    // as far as one lamp goes
    const ring = unseen(this.prop('mask_round'));
    ring.scale.setScalar(1.62);
    g.sfx('flick', 0.8);
    yield* this.shot(2, [23.85, 23.99], [0, 0], (t, dt) => {
      const k = smooth(0.1, 0.75, t);
      const look = between(LOOKS.void, LOOKS.home, k);
      applyLook(look);
      const sun = U.uSunDir.value;
      ring.position.set(-0.62, 0.95, -0.5).addScaledVector(sun, 6);
      ring.quaternion.setFromUnitVectors(V(0, 0, 1), sun);
      ring.visible = k > 0.35;
      walls.material.uniforms.uInst!.value.z = 0.96 * (1 - smooth(0, 0.7, k));
      table.material.uniforms.uInst!.value.z = 0;
      h.update(dt, V());
      const p = body(t);
      p.tail = [p.tail[0]!, p.tail[1]! + 0.06 * Math.sin(t * 4), p.tail[2]! + 0.55 * Math.sin(t * 4 - 0.8), p.tail[3]!, p.tail[4]! + 0.3 * Math.sin(t * 4 - 1.6)];
      p.ears = [p.ears[0]! + 0.5 * twitch(t, 1.2), p.ears[1]! + 0.4 * twitch(t, 0.7)];
      // one paw after the other, and each of them on whatever there is of her just there
      const gone = [smooth(0.6, 0.82, t), smooth(0.76, 0.98, t)];
      p.foreL = SIT.foreL.map((v, i) => lerp(v, low.foreL[i]!, gone[0]!));
      p.foreR = SIT.foreR.map((v, i) => lerp(v, low.foreR[i]!, gone[1]!));
      cat.take(p, at, facing);
      cat.paws.forEach((f, i) => (f.at.y = on.at(f.at.x, f.at.z) + 0.024 * Math.sin(Math.PI * (gone[i] ?? 0))));
      cat.breath = Math.sin(t * 5);
      cat.settle();
      const e = easeInOut(clamp(t / 1.6));
      const up = g.rig.upright;
      const d = g.rig.back(36, lerp(up ? 2.7 : 5.5, up ? 2.5 : 4.6, e), lerp(3.2, 2.9, e));
      this.cam(dt, -0.25, 1.3, d, -0.25, 1.12, 0, 36);
      g.aim(0, 0.6, 0);
    });
  }

  /** The light goes out, and then it is the time it was when all this began. */
  private *sleep(): Script {
    const g = this.g;
    const h = g.hero;
    this.stage('home', 2.2);
    this.music('home', 32);
    const bed = this.prop('sleep_sheet', 0.5);
    this.prop('sleep_hair', 0.5);
    const pillow = this.prop('sleep_pillow', 0.5);
    pillow.scale.set(1.16, 1.1, 1);
    pillow.position.y = -0.15;
    const blanket = this.prop('sleep_blanket', 0.5);
    blanket.position.set(0, -0.075, 0.2);
    this.cast('weary', 0, 0, 0, Math.PI);
    h.wear(false, false);
    h.hat(Infinity);
    h.face('sleep');
    // flat on her back: her head is where the pillow has it
    const m = V();
    const rest = (dt: number) => {
      h.update(dt, V());
      h.head.parent!.quaternion.identity();
      h.head.rotation.set(0, 0, 0.05);
      h.root.updateMatrixWorld(true);
      h.head.getWorldPosition(m);
      h.root.position.x -= m.x;
      h.root.updateMatrixWorld(true);
    };
    rest(0);
    const cat = this.puss();
    cat.asleep(true);
    const up = g.rig.upright;
    // on a tall page it lies on her, and on a wide one on her pillow. The closer to square the page is, the less there is of her
    const k = clamp((g.rig.aspect - 0.62) / 0.4);
    const size = up ? 0.82 : 0.92;
    const [x0, y0] = [up ? lerp(0.06, 0.08, k) : 0.325, up ? lerp(1.2, 1.25, k) : 1.43];
    // with all its weight on whatever comes up highest under it, and the rest of it makes itself comfortable
    const box = [x0 - 0.35, y0 - 0.35, x0 + 0.35, y0 + 0.35] as const;
    const on = new Relief([bed, pillow, blanket, h.mesh], ...box, 0.01, true);
    const under = Math.max(...[[0, 0], [-0.06, 0], [0.06, 0], [0, -0.06], [0, 0.06]].map(([x, y]) => on.at(x0 + x! * size, y0 + y! * size)));
    cat.root.position.set(x0, y0, under - BASE * size - 0.01);
    cat.root.scale.setScalar(size);
    cat.melt((x, y) => on.at(x, y));
    // what it lies on takes note of it. (Her pillow has enough to do with her)
    if (up) {
      const crease = this.prop('sleep_crease', 0.5);
      const cloth = new Relief([bed, pillow, blanket], ...box, 0.01, true);
      const lines = crease.geometry.attributes.position!;
      crease.geometry = this.folds ??= crease.geometry.clone();
      const laid = this.folds.attributes.position!;
      for (let i = 0; i < lines.count; i++) {
        const [x, y] = [x0 + lines.getX(i) * size, y0 + lines.getY(i) * size];
        laid.setXYZ(i, x, y, cloth.at(x, y) + 0.006);
      }
      laid.needsUpdate = true;
    }
    const beats = 3;
    const off = 1.1;
    const click = cue(off, () => g.sfx('flick', 1, 0.8));
    yield* this.shot(beats, [0, 0], [0, 0], (t, dt) => {
      rest(dt);
      cat.dream(Math.sin(t * 3.4), twitch(t, 0.5), Math.sin(t * 1.7) * 0.5);
      click(t);
      applyLook(between(LOOKS.home, LOOKS.asleep, smooth(off, off + 0.1, t)));
      // nobody is counting until the light is out, and then the night is over in no time
      const night = clamp((t - off - 0.2) / (beats * SLOW - off - 0.25));
      g.hud.hour(0.1 + 8.88 * night * night * (3 - 2 * night));
      const d = g.rig.back(30, up ? 0.5 : 0.9, 0.52) - t * 0.012;
      const [x, y] = [up ? 0 : 0.045, up ? 1.42 : 1.462];
      this.cam(dt, x, y, d, x, y, 0, 30, 0.02, 0.1);
    });
  }
}
