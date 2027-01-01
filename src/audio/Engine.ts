import { SR, type Wave } from './dsp';
import { grid, hitsAt, SONGS } from './score';
import type { Section, Sfx, Sound } from './Sound';

/** Loudness of each effect in the mix. */
const VOLUME: Record<Sfx, number> = {
  step: 0.2, jump: 0.42, land: 0.5, slide: 0.42, lane: 0.34, tick: 0.34, coffee: 0.8, close: 0.55, trip: 0.85, crash: 1, bump: 0.75, bowl: 0.85, bell: 0.42, slam: 0.95, door: 0.95, horn: 0.5, train: 0.8,
  beep: 0.5, stamp: 1, cut: 0.6, whoosh: 0.6, gate: 0.4, splash: 0.5, crank: 0.5, clock: 0.4, late: 1, pulse: 0.8, go: 0.7, brush: 0.5, fall: 0.8, thump: 1, depart: 0.8, clatter: 0.8, brake: 0.5, hiss: 0.7, tin: 0.26, hatch: 0.95, flap: 0.42,
  type: 0.34, roll: 0.8, paper: 0.6, key: 0.5, latch: 0.5, flick: 0.5, mew: 0.34, purr: 0.5, pad: 0.6,
};
/** Effects heavy enough for the band to get out of their way. */
const HEAVY = new Set<Sfx>(['crash', 'trip', 'slam', 'stamp', 'late', 'door', 'clatter', 'hatch']);
/** Repeated often enough to need a little variety. */
const LOOSE = new Set<Sfx>(['step', 'land', 'jump', 'lane', 'slide', 'bump', 'whoosh', 'splash', 'tin']);
const PENTATONIC = [0, 2, 4, 7, 9];
const VOLUME_ALL = 0.72;
/** What makes room for the kick. */
const UNDER = new Set<string>(['bass', 'drone', 'taiko', 'heart']);
/** How far ahead notes are handed to the browser, in seconds. */
const AHEAD = 0.14;

/** The same sound in a different number of samples. */
function stretch(w: Wave, n: number) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i * (w.length - 1)) / Math.max(1, n - 1);
    const k = Math.floor(p);
    out[i] = w[k]! + ((w[k + 1] ?? 0) - w[k]!) * (p - k);
  }
  return out;
}

/**
 * Plays the score and the effects. All the sound is computed up front, so once it is running
 * the only work left is telling the browser what to play when.
 */
export class Engine implements Sound {
  private ctx: BaseAudioContext | null = null;
  private waves = new Map<string, Wave>();
  private buffers = new Map<string, AudioBuffer>();
  private master!: GainNode;
  private muff!: BiquadFilterNode;
  private tone!: BiquadFilterNode;
  private duck!: GainNode;
  private bus: GainNode | null = null;
  /** Bass and drones: ducks under every kick, or the bottom end turns to soup. */
  private low: GainNode | null = null;
  private echo!: ConvolverNode;
  private fx!: GainNode;
  private song: Section = 'none';
  private lift = 0;
  private step = 0;
  private next = 0;
  private urgency = 0;
  private muffled = 0;
  private quiet = false;
  private held = false;
  private last = new Map<Sfx, number>();
  /** Whatever goes on until something puts a stop to it: the alarm clock, or the air on her way down the stairs. */
  private long: AudioBufferSourceNode | null = null;

  /** Work out every sound, in the background: it is the best part of a second of arithmetic. */
  prepare() {
    const w = new Worker(new URL('./synth.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<[string, Wave]>) => this.learn(...e.data);
  }

  /** Take delivery of one sound. */
  learn(name: string, wave: Wave) {
    this.waves.set(name, wave);
    if (this.ctx) this.load(name, wave);
  }

  private load(name: string, wave: Wave) {
    const c = this.ctx!;
    if (name.startsWith('room.')) {
      const l = this.waves.get('room.l');
      const r = this.waves.get('room.r');
      if (!l || !r) return;
      // unlike everything else, an echo has to be at the sound card's own rate
      const n = Math.floor((l.length * c.sampleRate) / SR);
      const ir = c.createBuffer(2, n, c.sampleRate);
      ir.copyToChannel(stretch(l, n), 0);
      ir.copyToChannel(stretch(r, n), 1);
      this.echo.buffer = ir;
      return;
    }
    const b = c.createBuffer(1, wave.length, SR);
    b.copyToChannel(wave as Float32Array<ArrayBuffer>, 0);
    this.buffers.set(name, b);
  }

  /** Browsers only allow sound after a key press or a tap; call this from one. */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.attach(new Ctx({ latencyHint: 'interactive' }));
      setInterval(() => this.pump(), 25);
    }
    const c = this.ctx as AudioContext;
    // (an iPhone has a third state, for when a call or the lock screen cut in)
    if (c.state !== 'running' && !document.hidden) void c.resume();
  }

  /** Stop the clock while nobody is looking. */
  hidden(on: boolean) {
    const c = this.ctx as AudioContext | null;
    if (c) void (on ? c.suspend() : c.resume());
  }

  attach(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const lowpass = (f: number) => {
      const b = ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.value = f;
      b.Q.value = 0.5;
      return b;
    };
    const squash = (threshold: number, ratio: number, attack: number, release: number) => {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = threshold;
      c.ratio.value = ratio;
      c.attack.value = attack;
      c.release.value = release;
      c.knee.value = 6;
      return c;
    };
    this.master = gain(this.quiet ? 0 : VOLUME_ALL);
    const ceiling = squash(-4, 20, 0.001, 0.07);
    this.muff = lowpass(20000);
    this.muff.connect(ceiling).connect(this.master).connect(ctx.destination);
    // the band is glued together gently; the effects go round it, so they always land on top
    this.duck = gain(1);
    this.tone = lowpass(16000);
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'highpass';
    rumble.frequency.value = 36;
    this.duck.connect(this.tone).connect(rumble).connect(gain(0.3)).connect(squash(-20, 2.4, 0.012, 0.13)).connect(this.muff);
    this.fx = gain(0.62);
    this.fx.connect(this.muff);
    this.echo = ctx.createConvolver();
    this.echo.connect(gain(0.9)).connect(this.duck);
    for (const [k, w] of this.waves) this.load(k, w);
    if (this.song !== 'none') this.section(this.song, this.lift);
  }

  section(s: Section, lift = 0, from = 0) {
    this.song = s;
    this.lift = lift;
    this.step = from;
    const c = this.ctx;
    if (!c) return;
    this.held = false;
    const now = c.currentTime;
    this.hush(now);
    this.next = now + 0.012;
    this.open(now);
    this.tone.frequency.setValueAtTime(SONGS[s]?.tone ?? 16000, now);
    this.duck.gain.cancelScheduledValues(now);
    this.duck.gain.setValueAtTime(1, now);
    this.pump();
  }

  /** A fresh, empty stage for the band. */
  private open(now: number) {
    this.drop(now);
    this.bus = this.ctx!.createGain();
    this.bus.connect(this.duck);
    this.low = this.ctx!.createGain();
    this.low.connect(this.bus);
  }

  pause(on: boolean) {
    const c = this.ctx;
    if (!c || on === this.held) return;
    this.held = on;
    const now = c.currentTime;
    if (on) {
      // step back over what was queued but never heard
      const sixteenth = grid(this.song);
      const queued = Math.max(0, Math.floor((this.next - now) / sixteenth));
      this.step -= queued;
      this.next -= queued * sixteenth + now;
      this.drop(now);
    } else {
      this.next += now;
      this.open(now);
    }
  }

  private hush(now: number) {
    this.long?.stop(now + 0.004);
    this.long = null;
  }

  /** Silence the band as it stands, including notes already queued. */
  private drop(now: number) {
    const old = this.bus;
    this.bus = null;
    if (!old) return;
    old.gain.cancelScheduledValues(now);
    old.gain.setTargetAtTime(0, now, 0.008);
    if (typeof window !== 'undefined') setTimeout(() => old.disconnect(), 400);
  }

  /** Queue everything due in the next `ahead` seconds. */
  pump(ahead = AHEAD) {
    const c = this.ctx;
    if (!c || !this.bus || this.song === 'none') return;
    const now = c.currentTime;
    const sixteenth = grid(this.song);
    // the tab was asleep: pick up where we would have been
    while (this.next < now - 0.03) {
      this.step++;
      this.next += sixteenth;
    }
    while (this.next < now + ahead) {
      const hits = hitsAt(this.song, this.step, this.urgency, this.lift);
      for (const h of hits) this.play(h.i, UNDER.has(h.i) ? this.low! : this.bus, this.next, h.v, h.rate, h.pan, h.wet, h.len);
      if (hits.some((h) => h.i === 'kick' || h.i === 'impact')) {
        this.low!.gain.setTargetAtTime(0.12, this.next, 0.004);
        this.low!.gain.setTargetAtTime(1, this.next + 0.06, 0.03);
      }
      this.step++;
      this.next += sixteenth;
    }
  }

  private play(name: string, out: AudioNode, at: number, v: number, rate = 1, pan = 0, wet = 0, len = 0) {
    const c = this.ctx!;
    const b = this.buffers.get(name);
    if (!b) return null;
    const src = c.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = v;
    let tail: AudioNode = src.connect(g);
    src.start(at);
    if (len > 0) {
      g.gain.setValueAtTime(v, at + len);
      g.gain.setTargetAtTime(0, at + len, 0.018);
      src.stop(at + len + 0.12);
    }
    if (pan) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      tail = g.connect(p);
    }
    tail.connect(out);
    if (wet) {
      const w = c.createGain();
      w.gain.value = wet;
      tail.connect(w).connect(this.echo);
    }
    return src;
  }

  sfx(name: Sfx, v = 1, pitch = 1) {
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.03) return;
    this.last.set(name, now);
    let rate = pitch;
    // a run of pickups climbs the scale
    if (name === 'tick') {
      const n = Math.min(14, Math.max(0, pitch - 1));
      rate = Math.pow(2, (PENTATONIC[n % 5]! + 12 * Math.floor(n / 5)) / 12);
    } else if (LOOSE.has(name)) rate *= 0.95 + Math.random() * 0.1;
    if (name === 'slam' || name === 'thump') this.hush(now);
    const src = this.play(name, this.fx, now, v * VOLUME[name], rate, 0, name === 'crash' || name === 'door' || name === 'late' || name === 'close' ? 0.16 : 0);
    if (name === 'bell' || name === 'fall') this.long = src;
    if (HEAVY.has(name)) {
      const d = this.duck.gain;
      d.cancelScheduledValues(now);
      d.setTargetAtTime(0.22, now, 0.004);
      d.setTargetAtTime(1, now + 0.2, 0.13);
    }
  }

  muffle(v: number) {
    if (!this.ctx || Math.abs(v - this.muffled) < 0.01) return;
    this.muffled = v;
    this.muff.frequency.setTargetAtTime(20000 * Math.pow(0.018, v), this.ctx.currentTime, 0.02);
  }

  tension(v: number) {
    this.urgency = v;
  }

  gap(seconds: number) {
    const c = this.ctx;
    if (!c) return;
    const d = this.duck.gain;
    d.cancelScheduledValues(c.currentTime);
    d.setTargetAtTime(0, c.currentTime, 0.006);
    d.setTargetAtTime(1, c.currentTime + seconds, 0.01);
  }

  mute(on: boolean) {
    this.quiet = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : VOLUME_ALL, this.ctx.currentTime, 0.02);
  }
}
