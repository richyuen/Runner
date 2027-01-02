import * as THREE from 'three';
import { Bike } from '../actors/Bike';
import type { Cat } from '../actors/Cat';
import type { Hand } from '../actors/Hand';
import { type ClipName, Hero } from '../actors/Hero';
import { BEAT } from '../audio/score';
import type { Sfx, Sound } from '../audio/Sound';
import type { Action, Input } from '../core/Input';
import { clamp, damp, easeInOut, lerp, Rng, smooth } from '../core/math';
import { Particles } from '../fx/Particles';
import type { Assets } from '../render/Assets';
import { FX, type Pipeline, SUN_SPAN } from '../render/Pipeline';
import { U } from '../render/uniforms';
import type { DayRecord, Hud } from '../ui/Hud';
import { applyLook, LOOKS, type LookName, type Weather, weathered } from '../world/looks';
import type { Flock } from '../world/birds';
import { type Placed, Stage } from '../world/Stage';
import { Sky } from '../world/Weather';
import { Bot } from './Bot';
import { contact, over, verge } from './collide';
import { BESIDE, Cuts } from './cuts';
import { cost, legBonus } from './days';
import { Juice } from './Juice';
import { ASIDE, ROOF } from './kinds';
import { drift, type Level, type Obstacle } from './Level';
import { Player } from './Player';
import { Rig, type Room } from './Rig';
import { layout, terrain, topOf } from './side';
import { layOut, ORDER, speedOf, type Zone, type ZoneId, ZONES } from './zones';

/** Seconds on the clock when the alarm goes off. */
const START = 30;
const CLOCK_MAX = 59;
/** A trail of four is worth one second. */
const TICK = 0.25;
const RUSH_TIME = 4.6;
/** How often she has to get a move right before nobody reminds her of it. */
const LEARNED = 3;
const WEATHERS: Weather[] = ['clear', 'smog', 'rain', 'clear', 'snow', 'sand'];
const forecast = (day: number) => WEATHERS[(day - 1) % WEATHERS.length]!;
/** How near the camera may get to the side of something it is passing, in metres. */
const BERTH = 0.34;
const BEST_KEY = 'runner.best';
const PREFS_KEY = 'runner.prefs';
const EVENINGS_KEY = 'runner.evenings';

/** localStorage, if the browser lets us have it. */
const recall = <T extends object>(key: string, or: T): T => {
  try {
    return { ...or, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<T>) };
  } catch {
    return or;
  }
};
const remember = (key: string, v: object) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // private browsing: it will be forgotten, and that is all
  }
};

export interface Best {
  score: number;
  day: number;
}

export type Script = Generator<void, void, number>;

interface Fling {
  p: Placed;
  vx: number;
  vy: number;
  vs: number;
  wx: number;
  wy: number;
  wz: number;
  t: number;
  floor: number;
  /** It hangs from something and cannot leave: how far it swings, in radians. */
  swing?: number;
}

export class Game {
  readonly scene = new THREE.Scene();
  readonly juice = new Juice();
  readonly rig = new Rig(this.juice);
  readonly player = new Player();
  readonly hero: Hero;
  readonly bike: Bike;
  readonly stage: Stage;
  /** What is visible through the windows. */
  readonly outside: Stage;
  readonly bits = new Particles();
  readonly sky = new Sky();
  readonly cuts: Cuts;

  state: 'title' | 'cut' | 'run' | 'late' = 'title';
  paused = false;
  day = 1;
  left = START;
  dist = 0;
  scoreV = 0;
  flow = 0;
  rush = 0;
  best: Best = recall(BEST_KEY, { score: 0, day: 0 });
  /** How each day so far has ended. */
  days: DayRecord[] = [];
  /** How many evenings she has had: the first of them is told from beginning to end. */
  evenings = recall(EVENINGS_KEY, { seen: 0 }).seen;
  /** Who is waiting for her at home. Comes later than everybody else. */
  cat: Cat | null = null;
  private prefs = recall(PREFS_KEY, { mute: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
  zone: Zone = ZONES.street;
  level: Level = { length: 1, obstacles: [], pickups: [], path: [] };
  weather: Weather = 'clear';
  /** Set by any key during a cut-scene. */
  skip = false;
  /** Seconds for which it is not: a jump that comes a moment too late is not a wish to see less. */
  deaf = 0;
  /** What came before has laid out this leg already, and runs on into it without a cut. */
  ready = false;
  /** Follows the known-good route; for testing and demos. */
  auto = false;
  /** Game-time step for this frame, after slow motion. */
  gdt = 0;
  hits = 0;
  private script: Script | null = null;
  private frame: (dt: number, s: number) => void = () => {};
  private first = 0;
  private tickHead = 0;
  private inv = 0;
  /** Metres she has yet to be put back, out of what she ran into. */
  private into = 0;
  private flings: Fling[] = [];
  private second = 0;
  private combo = 0;
  private comboT = 0;
  /** How often each kind of move has worked since it last went wrong. */
  private learned = { jump: 0, slide: 0, side: 0 };
  private lastStep = 0;
  private walkT = 0;
  readonly bot = new Bot();
  /** For how long she has been on this leg, in seconds. */
  intro = 0;
  /** How much of its way round her the camera leaves out, in seconds: as the days go by there is less and less time for it. */
  private early = 0;
  /** The camera is not looking where she is going yet. */
  private leading = false;
  private wind = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private focus = new THREE.Vector3();
  /** Where the smear pass thinks the camera is going, m/s. Staged shots set it by hand. */
  readonly drift = new THREE.Vector3();
  staged = false;
  /** Set when the scene has just been changed, so it can be posed and framed before anyone sees it. */
  fresh = false;
  /** The zone's own bus or train, for cuts that need to put another in its place. */
  vehicles: Placed[] = [];
  /** And whatever hers is pulled out from among. */
  parked: Placed[] = [];
  /** Who is sitting where she is about to come up. */
  waiting: Flock | null = null;
  /** What she is doing instead of whatever her feet are doing. */
  gesture: ClipName | null = null;
  /** Seeds every day. Fixed for tests, random for play. */
  seed = (Math.random() * 1e9) | 0;

  constructor(readonly assets: Assets, rig: ConstructorParameters<typeof Hero>[0], readonly hand: Hand, readonly pipe: Pipeline, readonly hud: Hud, readonly audio: Sound, private input: Input) {
    this.hero = new Hero(rig, { plain: assets.get('face'), brush: assets.get('face_brush'), bare: assets.get('bare') });
    this.bike = new Bike(assets);
    this.hero.body.add(this.bike.root);
    // Walls, ceilings and desks let the light through. Where it falls indoors is up to a louvre outside, which nobody sees
    this.stage = new Stage(assets, (p) => !/^(platform|stairs|pod_.*|s_(hall|plat|stairs|under|wipe|trunk).*)$/.test(p));
    // only slim things out there cast shadows, or the buildings would keep the sun out for good
    this.outside = new Stage(assets, (p) => /^(pole|tree|lamp|span)/.test(p), true);
    this.cuts = new Cuts(this);
    this.scene.add(this.hero.root, this.hero.scarf.mesh, this.stage.root, this.outside.root, this.bits.root, this.sky.mesh, this.cuts.set);
    this.input.onAction = this.hud.onAction = (a) => this.act(a);
    this.input.onTouch = (on) => this.hud.touch(on);
    this.settle();
    this.wirePlayer();
  }

  // ---------------------------------------------------------------- input

  private act(a: Action) {
    if (a === 'mute' || a === 'calm') {
      this.prefs[a] = !this.prefs[a];
      remember(PREFS_KEY, this.prefs);
      return this.settle();
    }
    if (a === 'pause') {
      if (this.state === 'run' || this.state === 'cut') this.setPaused(!this.paused);
      return;
    }
    if (a === 'restart') {
      this.setPaused(false);
      return this.begin();
    }
    if (this.paused) {
      if (a === 'start' || a === 'up') this.setPaused(false);
      return;
    }
    if (this.state === 'cut' && this.deaf <= 0) this.skip = true;
    if (this.state === 'title' && (a === 'start' || a === 'up')) this.begin();
    else if (this.state === 'late' && this.lateFor > 0.7 && (a === 'start' || a === 'up')) this.begin();
    if (this.state !== 'run' || this.gesture) return;
    if (a === 'left') this.player.move(-1);
    else if (a === 'right') this.player.move(1);
    // a tap will do for a jump
    else if (a === 'up' || a === 'start') this.player.up();
    else if (a === 'down') this.player.down();
  }
  lateFor = 0;

  setPaused(on: boolean) {
    if (on === this.paused) return;
    this.paused = on;
    this.hud.paused(on);
    this.audio.pause(on);
    // ease back in: nobody can pick up a run like this from a standing start
    if (!on && this.state === 'run') this.juice.slowmo(0.12, 0.35, 3, true);
  }

  /** Put the player's preferences into effect. */
  private settle() {
    this.juice.calm = this.prefs.calm;
    this.audio.mute(this.prefs.mute);
    this.hud.settings(this.prefs.mute, this.prefs.calm);
  }

  private wirePlayer() {
    const p = this.player;
    const at = () => this.zone.ground(p.s) + p.y;
    p.onJump = (big) => {
      this.audio.sfx('jump', 1, big ? 1.25 : 1);
      this.bits.dust(p.x, at(), -p.s, big ? 9 : 6, 1.2, p.speed);
      this.rig.bump(-1.6);
    };
    p.onLand = (hard) => {
      if (this.gesture) {
        // on her front, in the wet
        this.audio.sfx('splash', 1, 0.8);
        this.bits.splash(p.x, at(), -p.s - 0.5, 26, p.speed * 0.6, 1.1);
        return this.rig.bump(-4);
      }
      this.audio.sfx('land', clamp(hard / 14, 0.4, 1));
      this.bits.dust(p.x, at(), -p.s, 9, clamp(hard / 8, 0.8, 1.9), p.speed);
      this.rig.bump(-clamp(hard / 3.4, 1.5, 5));
    };
    p.onDeep = (thrown) => {
      const s = -p.s - (thrown ? 0 : 0.5);
      if (thrown) {
        // on top of somebody's car, and they let her know
        this.audio.sfx('land', 1, 0.6);
        this.audio.sfx('horn', 0.6, 0.9 + Math.random() * 0.5);
        for (const o of this.level.obstacles) for (const q of o.props) if (o.kind.deep && Math.abs(q.s - p.s) < 2.4 && Math.abs(q.x - p.x) < 1) this.dent(q);
      } else this.audio.sfx('bump', 0.9, 0.9);
      this.bits.dust(p.x, thrown ? p.y : 0, s, 8, 1.3, p.speed);
      if (this.sore) {
        this.sore = false;
        this.juice.shake(0.75);
        this.juice.hitstop(0.05);
        this.juice.burst(0.45, 8);
        this.bits.splat(p.x, p.y + 1, s, 12, 5, p.speed * 0.5);
        this.audio.sfx('trip');
      } else this.juice.shake(0.25);
    };
    p.onSlide = () => {
      this.audio.sfx('slide');
      this.rig.punch(1.4);
    };
    p.onLane = (dir) => {
      this.audio.sfx('lane', 0.8, 1 + dir * 0.05);
      this.bits.dust(p.x, at(), -p.s, 5, 1, p.speed, -dir * 2.4);
      this.juice.whipBy(dir * 0.009);
    };
  }

  sfx(n: Sfx, v?: number, pitch?: number) {
    this.audio.sfx(n, v, pitch);
  }

  // ---------------------------------------------------------------- the running order

  toTitle() {
    this.script = this.cuts.title();
  }

  begin() {
    this.hud.clear();
    this.juice.late = 0;
    this.script = this.commute();
  }

  /** Jump straight into one zone, for testing. */
  warp(id: ZoneId, day: number, on = true) {
    this.day = day;
    this.weather = forecast(day);
    this.left = START;
    this.hud.clear();
    this.script = (function* (g: Game): Script {
      if (!(yield* g.play(id))) return;
      if (on) yield* g.commute(ORDER.indexOf(id) + 1, day);
    })(this);
  }

  /** What is left of the day once she has clocked in, and then it is tomorrow. */
  private *evening(): Script {
    if (!(yield* this.cuts.evening.play(this.evenings))) return;
    this.evenings++;
    if (!this.auto) remember(EVENINGS_KEY, { seen: this.evenings });
  }

  /** One evening by itself, or only some scenes of it, and the morning after. For testing. */
  night(which: number | string) {
    this.hud.clear();
    this.script = (function* (g: Game): Script {
      yield* g.cuts.evening.play(which);
      yield* g.commute(0, 2);
    })(this);
  }

  /** The whole game, in order. */
  private *commute(from = 0, day = 1): Script {
    if (!from) {
      this.left = START;
      this.dist = this.scoreV = this.flow = this.rush = this.hits = 0;
      this.days = [];
    }
    for (this.day = day; ; this.day++, from = 0) {
      this.weather = forecast(this.day);
      if (!from) {
        // what the clock says when the alarm goes off is what she will have
        this.left = Math.max(this.left, START - (this.day - 1) * 1.5);
        this.hud.score(this.scoreV, 1, this.day);
        this.hud.progress(0, 0);
        yield* this.cuts.morning();
      }
      for (const id of ORDER.slice(from)) {
        yield* this.link(id);
        if (!(yield* this.play(id))) return;
      }
      yield* this.cuts.punch();
      yield* this.evening();
    }
  }

  /** From one leg to the next. Meanwhile the clock goes back by as much as she has been given. */
  private *link(id: ZoneId): Script {
    const { was } = this;
    const cut = this.cuts.before(id);
    let t = 0;
    if (id !== 'street') this.deaf = 0.35;
    for (let on = cut.next(0); !on.done; ) {
      const dt = yield;
      t += dt;
      if (was !== this.left && id !== 'street') this.hud.clock(lerp(was, this.left, easeInOut(clamp((t - 0.35) / 0.45))), false);
      on = cut.next(dt);
    }
    this.was = this.left;
  }
  /** What was left at the end of the last leg, before she was given any more. */
  private was = START;

  /** Run one zone. Returns false if the clock beat her. */
  *play(id: ZoneId): Generator<void, boolean, number> {
    this.enter(id);
    let hush = false;
    while (this.player.s < this.level.length) {
      const real = yield;
      this.run(this.gdt, real);
      // the band stops a beat before the cut, so the next one can land
      if (!hush && this.level.length - this.player.s < this.player.speed * BEAT * 0.85) {
        hush = true;
        this.audio.gap(4);
      }
      // (not while there is nothing under her, or very soon won't be)
      if (this.left <= 0 && !this.player.sunk && this.brink() > 2.6) {
        this.state = 'late';
        yield* this.cuts.late();
        return false;
      }
    }
    this.was = this.left;
    if (id !== 'office') {
      const bonus = legBonus(this.day, this.left);
      this.addTime(bonus);
      this.hud.pop(`+${bonus.toFixed(1)}`, 'time');
    }
    return true;
  }

  look(name: LookName, outdoors = false) {
    applyLook(outdoors ? weathered(LOOKS[name], this.weather) : LOOKS[name], /^(street|bike|roofs)/.test(name));
  }

  /** Cut to a zone, or carry on into one that has been laid out already. */
  enter(id: ZoneId) {
    if (!this.ready) this.build(id);
    this.ready = false;
    this.state = 'run';
    this.staged = false;
    this.fresh = true;
    const z = this.zone;
    this.hud.side(!!z.side);
    this.hud.slam(z.glyph, z.word, BESIDE[id]);
    // every day is a little higher and tighter than the last
    this.audio.section(z.music, Math.min(6, this.day - 1));
  }

  /**
   * Draw one frame of everything while the curtain is still down. The first use of a shader or a mesh
   * costs a fifth of a second, and it would always fall on a cut.
   */
  *warm(): Generator<void> {
    const live = this.weather;
    this.day = 3;
    this.weather = 'rain';
    this.seed ^= 1;
    for (const id of ORDER) {
      this.build(id);
      this.bits.dust(0, 0, -2, 1, 1);
      this.bits.smoke(0, 0, -2, 1, 0);
      this.bits.splat(0, 1, -2, 1, 1);
      this.bits.spark(0, 1, -2, 1, 0);
      this.bits.sheets(0, 1, -2, 1, 1, 0);
      this.bits.splash(0, 0, -2, 1, 0);
      for (const s of [0, this.level.length * 0.5]) {
        this.player.s = s;
        this.frame(0, s);
        this.pose(0);
        this.camera(0, 0);
        if (this.zone.side) this.pan(s);
        else this.stage.update(s, 75, this.zone.ahead);
        this.sky.update(0, this.rig.cam.position, this.wind);
        this.bits.update(0.02);
        this.draw();
      }
      yield;
    }
    this.cuts.evening.warm();
    this.draw();
    yield;
    // long enough to have been on the page once
    this.hud.rehearse(true);
    for (let i = 0; i < 3; i++) yield;
    this.hud.rehearse(false);
    this.weather = live;
    this.day = 1;
    this.seed ^= 1;
    this.juice.reset();
  }

  /** What the leg that has just been laid out is going to look like `t` seconds in, with her where she starts. Before it has begun, `t` is negative. */
  opening(t = 0) {
    this.intro = t;
    this.camera(0, 0);
    this.intro = 0;
    const { position, quaternion, fov } = this.rig.cam;
    const shot = { at: position.clone(), way: quaternion.clone(), fov };
    this.rig.cut();
    return shot;
  }

  /** Lay out a zone and drop her at the start of it. */
  build(id: ZoneId) {
    const z = (this.zone = ZONES[id]);
    this.state = 'run';
    this.staged = false;
    this.fresh = true;
    this.vehicles = [];
    this.parked = [];
    this.waiting = null;
    this.gesture = null;
    FX.span = SUN_SPAN;
    const speed = speedOf(z, this.day, this.rig.aspect);
    const rng = new Rng(this.seed + this.day * 7919 + ORDER.indexOf(id) * 131);
    this.stage.clear();
    this.stage.root.visible = true;
    this.outside.root.visible = id === 'train';
    this.level = layOut(z, this.stage, rng, speed, this.day);
    this.player.reset(z.spacing, speed, z.side ? terrain(this.level) : null);
    this.player.speed = speed * 0.9;
    const deep = this.level.obstacles.filter((o) => o.kind.deep);
    const last = this.level.length + (z.brink ?? Infinity);
    if (deep.length) this.player.hollow = (s, x) => s > last || deep.some((o) => over(o, s, x));
    this.sore = false;
    this.frame = z.setup(this, rng, this.level.length);
    this.stage.build();
    this.look(z.look, z.outdoors);
    const open = id === 'street' || id === 'bike' || id === 'bus';
    this.sky.set(this.weather, open, !!z.side);
    this.bits.wet = open && this.weather === 'rain';
    this.first = this.tickHead = 0;
    this.bot.reset();
    this.flings.length = 0;
    this.bits.clear();
    this.inv = 0.4;
    this.into = 0;
    this.intro = 0;
    // it has to be there by the time she is half-way to the first thing in her way
    this.early = z.opening ? Math.max(0, z.opening.hold + z.opening.swing - this.level.path[0]!.s / speed / 2) : 0;
    this.lastStep = 0;
    U.uSway.value.set(0, 0, 0.01);
    U.uBend.value.set(0, 0, 8, 0);
    this.bike.root.visible = id === 'bike';
    this.bike.rear(0, 0);
    this.hero.root.visible = this.hero.scarf.mesh.visible = true;
    this.hero.root.rotation.set(0, 0, 0);
    this.hero.body.rotation.set(0, 0, 0);
    this.hero.play(id === 'bike' ? 'bike' : 'run', 60, true);
    this.hero.snap();
    this.rig.cut();
  }

  /** From the side: only what is on the page, or about to throw its shadow on it. */
  pan(s: number) {
    const { wide, at } = layout(this.rig.aspect);
    // the backdrop is further off than she is, so there is more of it to be seen
    const deep = this.zone.id === 'street' ? 2.4 : 1.6;
    const spare = this.zone.id === 'office' ? 7 : 14;
    this.stage.update(s, wide * at * deep + spare, wide * (1 - at) * deep + spare, undefined, true);
  }

  /** Flat out, after something she is not going to catch. */
  lunge() {
    this.gesture = 'lunge';
    this.player.jump(0.6);
    this.sfx('whoosh', 0.7, 1.2);
  }

  showOutside(at: number, s: number, y = 0) {
    this.outside.root.position.set(0, y, -s + at);
    this.outside.update(at, 16, 165);
  }

  addTime(t: number) {
    this.left = Math.min(CLOCK_MAX, this.left + t);
  }

  // ---------------------------------------------------------------- one frame of running

  private run(dt: number, real: number) {
    const p = this.player;
    const z = this.zone;
    // people cannot start to read the road until the camera is behind her
    if (this.auto && !(this.leading && this.bot.think)) this.bot.drive(p, this.level, real);
    this.left -= dt;
    this.inv -= dt;
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    if (this.rush > 0) {
      this.rush -= dt;
      // it wears off, but never right in front of something
      if (this.rush <= 0) this.inv = Math.max(this.inv, 0.5);
      if (Math.random() < dt * 40) this.bits.spark(p.x, this.hop + z.ground(p.s) + 0.9, -p.s + 0.3, 1, p.speed * 0.4, 1.2);
    }
    const { sunk } = p;
    p.update(dt, this.rush > 0 ? 1.32 : 1);
    // back up before she had to be: nobody looks after her any longer than that
    if (sunk && !p.sunk) this.inv = Math.min(this.inv, 0.6);
    this.recoil(real);
    this.dist += p.s - p.prevS;
    const mult = this.mult;
    this.scoreV += (p.s - p.prevS) * mult;
    this.frame(dt, p.s);
    U.uBend.value.w = -p.s;

    this.movers(dt);
    this.collide(dt);
    this.collect(dt);
    this.fly(dt);
    this.teach();
    this.pose(dt);
    this.camera(real, dt);
    if (z.side) this.pan(p.s);
    else this.stage.update(p.s, this.leading ? 75 : 13, z.ahead);

    this.juice.late = smooth(9, 0, this.left) * 0.85;
    this.audio.tension(smooth(12, 1, this.left));
    if (this.left < 10 && Math.ceil(this.left) !== this.second) {
      this.second = Math.ceil(this.left);
      this.sfx('clock', 1.4 - this.left * 0.05, this.second % 2 ? 1 : 1.12);
    }
    this.hud.clock(this.left, true);
    this.hud.score(this.scoreV, mult, this.day, mult > 8 ? 1 : (this.flow % 8) / 8);
    this.hud.progress(ORDER.indexOf(z.id), p.s / this.level.length);
  }

  get mult() {
    return 1 + Math.min(8, Math.floor(this.flow / 8));
  }

  /** On past the end of the leg. It is the same as running, except that nothing is in her way any more, and nobody is steering. */
  coast(dt: number, real: number) {
    const p = this.player;
    p.update(dt, 1);
    this.frame(dt, p.s);
    U.uBend.value.w = -p.s;
    this.fly(dt);
    this.pose(dt);
    this.camera(real, dt);
    this.stage.update(p.s, 13, this.zone.ahead);
  }

  private movers(dt: number) {
    const p = this.player;
    this.walkT += dt;
    const step = Math.floor(this.walkT * 5.2) % 2;
    for (const o of this.level.obstacles) {
      if (!o.kind.move || o.hit || o.s < p.s - 14) continue;
      if (!o.awake) {
        if (p.s < o.wakeAt) continue;
        o.awake = true;
        const small = /courier/.test(o.name);
        if (small || /oncoming/.test(o.name)) this.sfx('horn', small ? 0.35 : 0.6, small ? 1.7 : 1);
      }
      drift(o, p, dt);
      for (const q of o.props) {
        q.s = o.s;
        if (o.name === 's_chair') q.ry += dt * 5;
      }
      if (o.name === 'walker') o.props.forEach((q, i) => (q.hidden = i !== step));
    }
  }

  private collide(dt: number) {
    const p = this.player;
    const obs = this.level.obstacles;
    while (this.first < obs.length && obs[this.first]!.s < p.s - 45) this.first++;
    for (let i = this.first; i < obs.length; i++) {
      const o = obs[i]!;
      if (o.s - o.kind.l > p.s + 60) break;
      if (o.hit) continue;
      if (!o.passed && o.s + o.kind.l < p.s - 0.2) {
        o.passed = true;
        // thin things are gone before the grace period is up, so settle the account here
        if (o.touch > 0 && this.inv <= 0 && !o.kind.deep) this.hit(o);
        else this.cleared(o);
        continue;
      }
      const c = contact(p, o);
      if (c === 'none' || this.into > 0.03) continue;
      if (o.kind.deep) this.drop(o, c === 'hit', dt);
      else if (c === 'top') {
        p.jump(0.92, true);
        this.style('Bounce', 40);
        this.juice.shake(0.2);
        this.sfx('land', 0.8, 0.7);
        this.squash(o);
        o.touch = 0;
      } else if (c === 'ledge') this.climb(o);
      else if (c === 'hit') {
        const side = p.prevS > o.s - o.kind.l && p.sinceLane < 0.25;
        if (this.rush > 0) this.bowl(o);
        else if (this.inv > 0) this.shrug(o, side);
        else {
          o.touch += dt;
          // a press that comes a moment too late still counts, if she is on her way out of trouble
          const grace = o.kind.way === 'block' ? (o.lane === p.lane ? 0 : 0.06) : 0.05;
          if (side || o.touch > grace) this.hit(o, side);
        }
      } else o.touch = 0;
    }
  }

  /** Nothing under her. If that is where she was jumping to, well and good; if not, it will cost her. */
  private drop(o: Obstacle, down: boolean, dt: number) {
    const p = this.player;
    if (!down) o.touch = 0;
    if (!down || p.sunk) return;
    const leapt = !p.grounded;
    if (!leapt && this.rush > 0) return p.jump(1, true);
    // off the edge of it, a press that comes a moment too late still counts
    o.touch += dt;
    if (!leapt && o.touch < 0.05) return;
    const { deep } = o.kind;
    const soft = deep! < ROOF;
    // as far as it goes, if there is nothing between this one and the next
    const all = [o];
    for (const q of this.level.obstacles) if (q.kind.deep && q.lane === o.lane && q.s > o.s && q.s - q.kind.l < verge(all.at(-1)!) + 0.6) all.push(q);
    const to = verge(all.at(-1)!);
    const near = to - p.s < 1.1;
    p.fall(to + 0.02, all.length > 1 ? Math.min(...all.map((q) => q.kind.deep!)) : deep!, all.flatMap((q) => q.props.map((c) => c.s)));
    for (const q of all) q.hit = true;
    // and where there is nothing to look out for yet, she may as well find out what happens
    const safe = this.rush > 0 || this.inv > 0 || p.s < this.level.path[0]!.s - 6;
    // whatever stands right behind it, she cannot have seen that coming
    this.inv = Math.max(this.inv, (to - p.s) / Math.max(6, p.speed) + 0.4);
    if (safe) return;
    if (leapt && soft) return this.style('Bounce', 40);
    if (leapt && near) return this.style('Close', 60);
    this.hits++;
    this.flow = this.combo = 0;
    this.learned[soft ? 'side' : 'jump'] = 0;
    this.sore = true;
    p.trip(soft ? 0.3 : 0.42);
    // off the top of a car it is only the long way round
    const lost = cost(soft ? 'bump' : 'trip', this.day);
    this.inv += 0.5;
    this.left -= lost;
    this.hud.pop(`−${lost.toFixed(1)}`, 'bad');
  }
  /** It will hurt when she gets to the bottom. */
  private sore = false;

  /** Metres to where there is nothing to stand on in her lane. */
  brink() {
    const p = this.player;
    let near = Infinity;
    for (const o of this.level.obstacles) if (o.kind.deep && p.s < verge(o) && over(o, o.s, p.x)) near = Math.min(near, Math.max(0, o.s - o.kind.l - p.s));
    return near;
  }

  /** Something has come down on it, and it gives a little. */
  private dent(q: Placed) {
    q.sy = 0.93;
    q.track.write(q);
  }

  /** Up onto it by her hands. */
  private climb(o: Obstacle) {
    const p = this.player;
    p.mount(topOf(o, p.s));
    o.touch = 0;
    this.sfx('jump', 0.7, 1.2);
    this.sfx('bump', 0.35, 1.5);
    this.bits.dust(p.x, this.zone.ground(p.s) + topOf(o, p.s), -p.s - 0.3, 5, 1, p.speed);
  }

  /** Something she got past. */
  private cleared(o: Obstacle) {
    const p = this.player;
    this.flow += o.lane === p.lane || o.lane === p.fromLane ? 1 : 0.35;
    if (this.rush > 0) return;
    const mine = o.lane === p.lane || o.kind.span === 'full';
    if (o.kind.way === 'jump' || o.kind.way === 'slide') this.learned[o.kind.way] += mine ? 1 : 0;
    else if (o.kind.way === 'ride') this.learned.jump++;
    else if (o.lane === p.fromLane && !mine && p.sinceLane < 2.2) this.learned.side++;
    const speed = Math.max(8, p.speed);
    const since = (o.kind.l * 2 + 0.4) / speed;
    if (o.kind.way === 'block' || o.kind.way === 'bounce') {
      // all the way from one end to the other, and not only past the last of it
      if (o.kind.deep && mine && !p.bounced && p.sinceLane > since) this.style('Long jump', 80);
      else if (o.lane === p.fromLane && p.lane !== o.lane && p.sinceLane - since < 0.17) this.style('Close', 60, true);
      else if ((o.kind.move ?? 0) > 5 && Math.abs(o.x - p.x) < o.kind.w + 1.6) this.style('Close', 60, true);
    } else if (mine) {
      if ((o.kind.move ?? 0) > 4) this.style('Close', 60, true);
      else if (o.kind.way === 'jump' && !p.grounded && p.sinceJump - since < 0.15) this.style('Late jump', 50, true);
      else if (o.kind.way === 'slide' && p.sliding > 0 && p.sinceSlide - since < 0.12) this.style('Limbo', 50, true);
    }
  }

  private style(text: string, pts: number, slow = false) {
    this.combo++;
    this.comboT = 1.6;
    this.scoreV += pts * this.mult;
    this.flow += 1;
    this.hud.pop(text, 'good');
    if (slow) {
      this.juice.slowmo(0.35, 0.09, 9);
      this.rig.punch(-3);
      this.sfx('close', 1, 1 + this.combo * 0.06);
      this.juice.whipBy(0, 0.006);
    }
  }

  private hit(o: Obstacle, side = false) {
    const p = this.player;
    o.hit = true;
    this.hits++;
    this.flow = 0;
    this.combo = 0;
    const g = this.zone.ground(p.s);
    const w = o.kind.way;
    this.learned[w === 'jump' || w === 'slide' ? w : w === 'ride' ? 'jump' : 'side'] = 0;
    this.inv = 1.15;
    let lost: number;
    if (side && (w === 'block' || w === 'bounce')) {
      lost = cost('bump', this.day);
      p.shove();
      p.pace = Math.min(p.pace, 0.72);
      p.tripT = 0.3;
      this.juice.shake(0.55);
      this.juice.hitstop(0.045);
      this.bits.splat(lerp(p.x, o.x, 0.5), g + 1, -p.s, 8, 4, p.speed);
      this.sfx('bump');
      this.inv = 0.7;
      o.hit = false;
      o.touch = 0;
      if (o.kind.l < 1) this.fling(o, 0.35, Math.sign(o.x - p.x));
    } else if (w === 'block' || w === 'bounce' || w === 'ride') {
      lost = cost('crash', this.day);
      p.trip(0.12);
      p.speed = -4.5;
      // where there are lanes it is what she ran into that gives way, and from the side it is she who does
      const into = Math.max(0, p.s - (o.s - o.kind.l - 0.25));
      if (this.zone.side) this.into = into;
      else this.shove(o, into);
      if (w === 'ride') {
        // there is no way round it: she picks herself up and climbs over
        o.hit = false;
        o.touch = 0;
        this.inv = 1.7;
      }
      this.juice.shake(1);
      this.juice.hitstop(0.09);
      this.juice.burst(0.85, 5);
      this.juice.invert = 0.7;
      this.bits.splat(p.x, g + 1.1, -p.s - 0.4, 18, 6.5);
      this.sfx('crash');
      if (w === 'ride') this.squash(o, 0.94);
      else if (o.kind.l < 1.1) this.fling(o, 0.8);
      else this.dodge(o);
    } else {
      lost = cost('trip', this.day);
      p.trip(0.42);
      this.juice.shake(0.75);
      this.juice.hitstop(0.055);
      this.juice.burst(0.45, 8);
      this.bits.splat(p.x, g + (w === 'slide' ? 1.4 : 0.5), -p.s, 12, 5, p.speed * 0.5);
      this.sfx('trip');
      this.fling(o, w === 'slide' ? 0.25 : 0.6);
    }
    this.left -= lost;
    this.hud.pop(`−${lost.toFixed(1)}`, 'bad');
  }

  /** Nothing can hurt her for a moment, nor may it once the moment is over: she bounces off what is beside her, and knocks over or gets round the rest. */
  private shrug(o: Obstacle, side: boolean) {
    const p = this.player;
    if (side && (o.kind.way === 'block' || o.kind.way === 'bounce')) p.shove();
    else if (o.kind.way === 'ride') this.climb(o);
    else if (o.lane === p.lane || o.kind.span === 'full') {
      o.hit = true;
      if (o.kind.l < 1.1) this.fling(o, 0.4);
      else this.dodge(o);
    }
  }

  /** Push her into whichever neighbouring lane has room. */
  private dodge(o: Obstacle) {
    const p = this.player;
    const free = [p.lane - 1, p.lane + 1].filter((l) => l >= 0 && l <= 2);
    free.sort((a, b) => this.roadLeft(b, o) - this.roadLeft(a, o));
    p.fromLane = p.lane;
    p.lane = free[0]!;
    // once she is round it, it can do no more harm
  }

  /** Metres to the next thing in a lane that she would have to go round. Less than nothing if it is right beside her. */
  private roadLeft(lane: number, but?: Obstacle) {
    const p = this.player;
    const x = (lane - 1) * p.spacing;
    let near = 99;
    for (const q of this.level.obstacles) if (!q.hit && q !== but && q.s + q.kind.l > p.s - 1 && Math.abs(q.x - x) < q.kind.w + 0.2 && (q.kind.way === 'block' || q.kind.way === 'bounce')) near = Math.min(near, q.s - q.kind.l - p.s);
    return near;
  }

  /** Coffee: things get out of her way whether they want to or not. */
  private bowl(o: Obstacle) {
    o.hit = true;
    const p = this.player;
    this.fling(o, 1.5);
    this.juice.shake(0.5);
    this.juice.hitstop(0.03);
    this.bits.splat(p.x, this.zone.ground(p.s) + 0.9, -p.s - 0.6, 10, 7, p.speed);
    this.sfx('bowl', 1, 0.9 + Math.random() * 0.3);
    this.scoreV += 80 * this.mult;
    this.flow += 1;
    this.hud.pop('Smash', 'good');
  }

  /** Back out of what she ran into. Time has all but stopped for her by then, but it still has to be seen to happen. */
  recoil(real: number) {
    const by = this.into * (1 - Math.exp(-18 * real));
    this.into -= by;
    this.player.s -= by;
  }

  /** Further along the road by so much. */
  private shove(o: Obstacle, by: number) {
    o.s += by;
    for (const q of o.props) {
      q.s += by;
      q.track.write(q);
    }
  }

  private squash(o: Obstacle, sy = 0.86) {
    for (const q of o.props) {
      q.sy = sy;
      q.track.write(q);
    }
  }

  private fling(o: Obstacle, k: number, dir = 0) {
    const p = this.player;
    // seen from the side, things have to fly away from the page: towards it they would hide what comes next
    if (this.zone.side) dir ||= -1;
    for (const q of o.props) {
      if (o.kind.swings) {
        // (what it hangs from has nothing to do with it)
        if (q.track.name !== 'r_line') this.flings.push({ p: q, vx: 0, vy: 0, vs: 0, wx: 0, wy: 0, wz: 0, t: 0, floor: 0, swing: -o.kind.swings });
        continue;
      }
      if (this.zone.side && o.kind.way === 'slide' && q.y > 5) {
        this.flings.push({ p: q, vx: 0, vy: 0, vs: 0, wx: 0, wy: 0, wz: 0, t: 0, floor: 0, swing: 0.1 + 0.16 * Math.min(1, k) });
        continue;
      }
      const side = dir || Math.sign(q.x - p.x + (Math.random() - 0.5) * 0.4) || 1;
      const heavy = o.kind.l > 1.2 ? 0.6 : 1;
      this.flings.push({
        p: q, vx: side * (2 + Math.random() * 4) * k * heavy, vy: (3.4 + Math.random() * 3) * k * heavy, vs: p.cruise * (0.55 + Math.random() * 0.4) * Math.min(1, k + 0.2),
        wx: -(2 + Math.random() * 6) * k * heavy, wy: (Math.random() - 0.5) * 7 * k, wz: -side * Math.random() * 6 * k * heavy, t: 0, floor: q.y,
      });
    }
  }

  /** She is going down: knock over what she can, and say where she will stop if she can't. */
  scatter(): number {
    const p = this.player;
    let wall = Infinity;
    for (const o of this.level.obstacles) {
      if (o.hit || o.kind.deep || o.s + o.kind.l < p.s || o.s - o.kind.l > p.s + 9 || Math.abs(o.x - p.x) > o.kind.w + 0.35) continue;
      if (this.zone.side) {
        // she goes down under what hangs there, stays on top of what she is on, and stops short of what she would have to climb
        if (o.kind.way === 'slide' || o.kind.aside) continue;
        if (o.kind.top) {
          if (o.s - o.kind.l > p.s || p.y < topOf(o, p.s) - 0.3) wall = Math.min(wall, Math.max(p.s, o.s - o.kind.l - 0.7));
          continue;
        }
      }
      o.hit = true;
      if (o.kind.l > 1.2 || o.kind.way === 'block') wall = Math.min(wall, Math.max(p.s, o.s - o.kind.l - 0.7));
      else this.fling(o, 0.8);
    }
    return wall;
  }

  tumble(dt: number) {
    this.fly(dt);
  }

  private fly(dt: number) {
    for (let i = this.flings.length - 1; i >= 0; i--) {
      const f = this.flings[i]!;
      f.t += dt;
      if (f.swing) {
        f.p.rx = f.swing * Math.sin(f.t * 5.2) * Math.exp(-f.t * 0.9);
        f.p.track.write(f.p);
        if (f.t > 4) this.flings.splice(i, 1);
        continue;
      }
      f.vy -= 17 * dt;
      f.p.s += f.vs * dt;
      f.p.x += f.vx * dt;
      f.p.y += f.vy * dt;
      f.p.rx += f.wx * dt;
      f.p.ry += f.wy * dt;
      f.p.rz += f.wz * dt;
      if (f.p.y < f.floor && f.vy < 0) {
        f.p.y = f.floor;
        f.vy *= -0.35;
        f.vs *= 0.5;
        f.vx *= 0.6;
        f.wx *= 0.4;
        f.wz *= 0.4;
      }
      f.p.track.write(f.p);
      if (f.t > 2.2) this.flings.splice(i, 1);
    }
  }

  private collect(dt: number) {
    const p = this.player;
    const list = this.level.pickups;
    const g = this.zone.ground(p.s);
    while (this.tickHead < list.length && list[this.tickHead]!.s < p.s - 6) this.tickHead++;
    this.tickSpin += dt * 6;
    const reach = this.rush > 0 ? 3.4 : 1.12;
    // from the side it can be seen whether she touches them; elsewhere she gets the benefit of the doubt
    const tall = !this.zone.side ? 1.25 : this.rush > 0 ? 2.8 : 1;
    for (let i = this.tickHead; i < list.length; i++) {
      const t = list[i]!;
      if (t.s > p.s + 120) break;
      if (t.taken) continue;
      // from the side they keep their faces to the page
      if (this.zone.side) t.prop.ry = Math.PI / 2 + Math.sin(this.tickSpin + t.s) * 0.8;
      else t.prop.ry += dt * 5.5;
      if (t.s > p.s + 1.5 || t.s < p.prevS - 1.2) continue;
      if (Math.abs(t.x - p.x) > reach || Math.abs(t.y - (p.y + p.height * 0.55)) > tall) continue;
      t.taken = t.prop.hidden = true;
      this.bits.spark(t.x, t.y + g, -t.s, t.coffee ? 14 : 5, p.speed);
      if (t.coffee) this.drink();
      else {
        this.addTime(TICK);
        this.scoreV += 10 * this.mult;
        this.ticks = this.tickT > 0 ? this.ticks + 1 : 1;
        this.tickT = 0.6;
        this.sfx('tick', 1, this.ticks);
        if (this.ticks % 4 === 0) this.hud.pop('+1.0', 'time');
      }
    }
    this.tickT -= dt;
  }
  private ticks = 0;
  private tickT = 0;
  private tickSpin = 0;

  private drink() {
    this.rush = RUSH_TIME;
    this.juice.burst(0.7, 4);
    this.juice.flash(0.55, 9);
    this.juice.hitstop(0.05);
    this.rig.punch(9);
    this.sfx('coffee');
    this.hud.pop('Coffee', 'good');
  }

  /**
   * On the first day, say how to get past whatever is in her way: what to do as soon as it is the next thing, and
   * when to do it. Until a move has worked, and again after it has gone wrong, the world waits for her to make it.
   */
  private teach() {
    const p = this.player;
    if (this.zone.side) return this.teachSide();
    const x = (p.lane - 1) * p.spacing;
    const speed = Math.max(8, p.speed);
    // gone for a blink after a sidestep: if it is still there afterwards, one was not enough
    const o = this.day > 1 || this.auto || this.leading || !p.grounded || p.sinceLane < 0.12 ? undefined : this.level.obstacles.find((q) => !q.hit && q.s + q.kind.l > p.s && Math.abs(q.x - x) < q.kind.w + 0.2);
    // seconds until she gets to it
    const near = o ? (o.s - o.kind.l - p.s) / speed : 9;
    if (!o || near > 1.7 || near < Math.max(this.rush, this.inv)) return this.hud.hint(null);
    const { way } = o.kind;
    if (way === 'jump' || way === 'slide') {
      const mid = (o.s - p.s) / speed;
      const done = p.sliding > mid + 0.05;
      if (done || this.learned[way] >= LEARNED) return this.hud.hint(null);
      this.hud.hint(way === 'jump' ? 'up' : 'down', mid < 0.6);
      if (!this.learned[way] && mid < 0.28 && mid > 0.1) this.juice.hold(0.05);
      return;
    }
    if (this.learned.side >= LEARNED) return this.hud.hint(null);
    const safe = this.level.path.find((q) => q.s > o.s - o.kind.l);
    const to = p.lane + (Math.sign((safe?.lane ?? p.lane) - p.lane) || (p.lane === 2 || (p.lane && this.roadLeft(p.lane - 1) > this.roadLeft(p.lane + 1)) ? -1 : 1));
    const open = this.roadLeft(to) > speed * 0.3 && p.s > (safe && safe.lane === to ? safe.open : 0);
    const far = !!safe && Math.abs(safe.lane - p.lane) > 1;
    this.hud.hint(to < p.lane ? 'left' : 'right', open && (far || near < 1.1));
    if (!this.learned.side && open && near < 0.36) this.juice.hold(0.05);
  }

  /** The same where there is only one way to go: the course knows what to do next, and when. */
  private teachSide() {
    const p = this.player;
    const speed = Math.max(8, p.speed);
    const q = this.day > 1 || this.auto || this.intro < 0.7 || !p.footed ? undefined : this.level.path.find((r) => r.s > p.s && !(r.low && p.y > 0.3));
    // seconds until it is time
    const due = q ? (q.s - p.s) / speed - q.lead! : 9;
    const o = q && this.level.obstacles.find((r) => !r.hit && r.s + r.kind.l > q.s - 0.5);
    if (!q || !o || due > 1.3 || due + q.lead! < Math.max(this.rush, this.inv)) return this.hud.hint(null);
    const way = q.way === 'slide' ? 'slide' : 'jump';
    if (this.learned[way] >= LEARNED || (way === 'slide' && p.sliding > 0)) return this.hud.hint(null);
    this.hud.hint(way === 'jump' ? 'up' : 'down', due < 0.2);
    // there is a little time yet after the best moment has gone: that passes slowly, and until it has worked once hardly at all
    if (due < 0.03 && due > -q.lead! * 0.55) this.juice.hold(this.learned[way] ? 0.35 : 0.05);
  }

  // ---------------------------------------------------------------- how she moves

  /** How far off the ground she is drawn: under a roof a leap is more of a swing from a strap. */
  get hop() {
    const { y, jumpH } = this.player;
    return y * Math.min(1, (this.zone.headroom ?? jumpH) / jumpH);
  }

  private pose(dt: number) {
    const p = this.player;
    const h = this.hero;
    const g = this.zone.ground(p.s);
    const riding = this.zone.id === 'bike';
    const slope = (this.zone.ground(p.s + 0.5) - this.zone.ground(p.s - 0.5)) * 0.35;
    // what stands a little behind her way is easier to stay on top of from a little further in
    this.inset = damp(this.inset, this.zone.side && this.level.obstacles.some((o) => o.kind.aside && Math.abs(o.s - p.s) < o.kind.l && p.y > o.kind.y1 - 0.5) ? -ASIDE + 0.5 : 0, 12, dt);
    h.root.position.set(p.x + this.inset, g + this.hop, -p.s);
    let clip: ClipName = riding ? 'bike' : 'run';
    if (riding) {
      h.rate = 0.75 + p.speed * 0.022;
      // a slide is a skid: lay it down and go under
      const lay = p.sliding > 0 ? smooth(0, 0.1, p.sinceSlide) * smooth(0, 0.14, p.sliding) : 0;
      h.body.rotation.z = damp(h.body.rotation.z, clamp(-p.vx * 0.045, -0.5, 0.5) + lay * 1.12, 24, dt);
      h.body.rotation.y = damp(h.body.rotation.y, clamp(-p.vx * 0.03, -0.35, 0.35) + lay * 0.5, 20, dt);
      h.body.rotation.x = damp(h.body.rotation.x, p.grounded ? 0 : lerp(0.55, -0.3, p.airT), 18, dt);
      if (p.tripping) h.body.rotation.z += Math.sin(this.walkT * 40) * 0.12;
      this.bike.steer = damp(this.bike.steer, clamp(-p.vx * 0.05, -0.6, 0.6), 20, dt);
      this.bike.update(dt, p.speed, h.phase);
      if (this.bits.wet && p.grounded && Math.random() < dt * 40) this.bits.splash(p.x, g, -p.s + 0.6, 2, p.speed * 0.75, 0.7);
      if (lay > 0.4 && Math.random() < dt * 60) this.bits.spark(p.x - 0.3, g + 0.08, -p.s + 0.3, 1, p.speed * 0.4, 2);
    } else {
      if (!p.grounded) clip = p.bounced ? 'vault' : this.zone.id === 'train' ? 'hang' : 'jump';
      else if (p.sliding > 0) clip = 'slide';
      else if (p.tripping) clip = 'trip';
      clip = this.gesture ?? clip;
      const d = h.duration(clip);
      h.rate = clip === 'run' ? 0.92 + p.speed * 0.023 : clip === 'slide' ? 1 : clip === 'trip' ? d / 0.55 : d / p.airTime;
      h.body.rotation.z = damp(h.body.rotation.z, clamp(-p.vx * 0.036, -0.42, 0.42), 22, dt);
      h.body.rotation.y = damp(h.body.rotation.y, clamp(-p.vx * 0.045, -0.6, 0.6), 22, dt);
      h.body.rotation.x = damp(h.body.rotation.x, slope, 14, dt);
    }
    if (h.playing !== clip) {
      h.play(clip, clip === 'run' ? 18 : 34, true);
      // off the end of a roof she is already on her way down
      if (p.fell) h.seek(0.5);
    }
    // smears: she leaves herself behind when she darts, leaps or bolts
    const fast = clamp((p.speed - 14) / 26);
    // (from the side there is all of it to be seen, and less will do)
    h.smear.value.set(-p.vx * 0.021, -p.vy * 0.012, (0.05 + fast * 0.26 + (this.rush > 0 ? 0.4 : 0)) * (this.zone.side ? 0.5 : 1));
    this.wind.set(-p.vx * 0.5, -p.vy * 0.35, p.speed * (p.grounded ? 1 : 0.9));
    h.update(dt, this.wind);

    const feet = g + p.y;
    if (this.gesture) {
      if (p.grounded && Math.random() < dt * 70) this.bits.splash(p.x, feet, -p.s - 0.7, 3, p.speed * 0.5, 0.7);
    } else if (p.grounded && !riding && p.sliding <= 0) {
      const half = Math.floor(h.phase * 2);
      if (half !== this.lastStep) {
        this.lastStep = half;
        this.sfx(this.zone.tread ?? 'step', 0.6, half ? 1 : 0.92);
        this.bits.dust(p.x + (half ? 0.1 : -0.1), feet, -p.s + 0.1, 1, 0.55, p.speed);
      }
    }
    if (p.sliding > 0 && Math.random() < dt * 60) this.bits.dust(p.x, feet, -p.s - 0.2, 1, 0.9, p.speed * 0.6);
  }

  /** How far to the side of her way she is drawn. */
  private inset = 0;

  private gap: Room = { lo: 0, hi: 0, soonLo: 0, soonHi: 0 };
  /**
   * The camera goes round whatever is too tall for it to go over, and never through it. It trails her, so it is still
   * passing what she has just left behind.
   */
  private room = (s: number, y: number): Room => {
    const r = this.gap;
    r.lo = r.soonLo = -99;
    r.hi = r.soonHi = 99;
    const x = this.rig.cam.position.x;
    const soon = Math.max(5, this.player.speed * 0.3);
    const obs = this.level.obstacles;
    for (let i = this.first; i < obs.length; i++) {
      const o = obs[i]!;
      const k = o.kind;
      if (o.s - k.l > s + 40) break;
      if ((o.hit && k.l < 1.1) || s > o.s + k.l + 0.3 || s < o.s - k.l - soon) continue;
      if (y > k.y1 + 0.15) continue;
      // keep to whichever side it is already on, or to hers if it has yet to choose, as soon as she has
      const now = s > o.s - k.l - 0.3;
      const on = Math.abs(x - o.x) > k.w;
      const of = (now && on ? x : this.player.x) - o.x;
      if (!now && Math.abs(of) < k.w) continue;
      const side = Math.sign(of) || 1;
      const edge = o.x + side * (k.w + BERTH);
      if (side > 0) {
        r.soonLo = Math.max(r.soonLo, edge);
        if (now) r.lo = Math.max(r.lo, edge - BERTH + 0.1);
      } else {
        r.soonHi = Math.min(r.soonHi, edge);
        if (now) r.hi = Math.min(r.hi, edge + BERTH - 0.1);
      }
    }
    // hemmed in: split the difference
    if (r.lo > r.hi) r.lo = r.hi = (r.lo + r.hi) / 2;
    if (r.soonLo > r.soonHi) r.soonLo = r.soonHi = (r.soonLo + r.soonHi) / 2;
    return r;
  };

  private camera(real: number, dt: number) {
    const p = this.player;
    const z = this.zone;
    this.intro += real;
    if (z.side) {
      // it opens right up close, and pulls out on the beat
      const close = this.juice.calm ? 0 : 1 - easeInOut(clamp((this.intro - 0.9 * BEAT) / (1.5 * BEAT)));
      this.leading = close > 0.2;
      this.rig.side(real, { dt, s: p.s, y: p.y, speed: p.speed, rush: this.rush > 0 ? 1 : 0, ground: z.ground, close });
      FX.shutter = 1 / (this.rush > 0 ? 46 : 72);
      this.drift.set(0, 0, -p.speed);
      this.focus.set(-3, z.ground(p.s + 5), -p.s - 6);
      return;
    }
    const rush = clamp((p.speed - 15) / 26) * 0.75 + (this.rush > 0 ? 0.55 : 0);
    this.rig.chase(real, { view: z.view!, dt, s: p.s, speed: p.speed, x: p.x, vx: p.vx, rush, limitX: z.limitX, limitY: z.limitY, straps: z.straps, room: this.room });
    this.leading = !this.juice.calm && this.rig.arrive(this.intro + this.early, z.opening!, this.hop, p.s);
    FX.shutter = 1 / (this.rush > 0 ? 46 : 72);
    this.drift.set(p.vx * 0.5, 0, -p.speed);
    this.focus.set(0, z.ground(p.s + 20), -p.s - (z.outdoors && z.id !== 'train' ? 24 : 16));
  }

  // ---------------------------------------------------------------- main loop

  /** Where the sun's shadow camera should look during staged shots. */
  aim(x: number, y: number, z: number) {
    this.focus.set(x, y, z);
  }

  update(real: number) {
    this.input.poll();
    if (this.paused) return;
    const k = this.juice.update(real);
    this.gdt = real * k;
    U.uTime.value += real;
    this.deaf -= real;
    const b = Math.floor(U.uTime.value * 9);
    U.uBoil.value.set((b * 0.377) % 1, (b * 0.713) % 1);
    this.advance(real);
    if (this.fresh) {
      // a cut: run the first moment of the new shot now, or one frame shows the old camera in the new place
      this.fresh = false;
      this.gdt = 0;
      this.advance(0);
    }
    this.juice.apply();
    this.bits.update(this.gdt);
    this.sky.update(this.gdt, this.rig.cam.position, this.wind);
    this.hud.update(real);
    this.audio.muffle(clamp(1 - k) * 0.8);
    this.vel.copy(this.drift).multiplyScalar(this.staged ? 1 : k);
  }

  private advance(dt: number) {
    if (this.script?.next(dt).done) this.script = null;
  }

  draw() {
    this.pipe.render(this.scene, this.rig.cam, this.vel, this.focus);
  }

  saveBest() {
    const better = this.scoreV > this.best.score;
    this.best = { score: Math.max(this.best.score, Math.floor(this.scoreV)), day: Math.max(this.best.day, this.day) };
    // the autopilot is nobody, and has no best to keep
    if (!this.auto) remember(BEST_KEY, this.best);
    return better;
  }
}
