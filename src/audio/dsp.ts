/**
 * Every sound in the game is worked out here, sample by sample. Nothing in this file knows about
 * the browser: it only fills arrays with numbers.
 */
export const SR = 44100;
export type Wave = Float32Array;

const TAU = Math.PI * 2;
const { sin, exp, abs, min, max, pow, tanh, floor, ceil, sign } = Math;

let seed = 20240607;
/** White noise, -1..1. Seeded, so the game sounds the same every time. */
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return seed / 2147483648;
};

export function make(seconds: number, f: (t: number, i: number) => number): Wave {
  const n = ceil(seconds * SR);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = f(i / SR, i);
  return b;
}

type Filter = 'lp' | 'hp' | 'bp';

/** Biquad filter; `f` may move over time. */
export function filter(b: Wave, kind: Filter, f: number | ((t: number) => number), q = 0.707): Wave {
  const out = new Float32Array(b.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < b.length; i++) {
    if (i === 0 || (typeof f === 'function' && i % 24 === 0)) {
      const w = (TAU * min(SR * 0.45, max(15, typeof f === 'function' ? f(i / SR) : f))) / SR;
      const c = Math.cos(w);
      const al = sin(w) / (2 * q);
      const a0 = 1 + al;
      if (kind === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; }
      else if (kind === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); }
      else { b0 = al; b1 = 0; b2 = -al; }
      b0 /= a0; b1 /= a0; b2 /= a0;
      a1 = (-2 * c) / a0;
      a2 = (1 - al) / a0;
    }
    const x = b[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

export const drive = (b: Wave, k: number) => b.map((x) => tanh(x * k) / tanh(k));
export const shape = (b: Wave, f: (t: number) => number) => b.map((x, i) => x * f(i / SR));

/** Sum of [wave, gain, delay in seconds]. */
export function mix(...parts: (readonly [Wave, number, number?])[]): Wave {
  const n = max(...parts.map(([w, , d = 0]) => w.length + floor(d * SR)));
  const out = new Float32Array(n);
  for (const [w, g, d = 0] of parts) {
    const o = floor(d * SR);
    for (let i = 0; i < w.length; i++) out[i + o]! += w[i]! * g;
  }
  return out;
}

/** Scale to a peak and round off both ends so nothing clicks. */
export function level(b: Wave, peak: number, tail = 0.006): Wave {
  let m = 1e-6;
  for (const x of b) m = max(m, abs(x));
  const k = peak / m;
  const n = floor(tail * SR);
  return b.map((x, i) => x * k * min(1, i / 24) * min(1, (b.length - 1 - i) / n));
}

const saw = (p: number) => 2 * (p - floor(p + 0.5));
/** Sine whose pitch moves. */
function sweep(seconds: number, f: (t: number) => number, amp: (t: number) => number): Wave {
  let p = 0;
  return make(seconds, (t) => {
    p += f(t) / SR;
    return sin(p * TAU) * amp(t);
  });
}
/** The same with an edge to it. */
function sawn(seconds: number, f: (t: number) => number, amp: (t: number) => number): Wave {
  let p = 0;
  return make(seconds, (t) => {
    p += f(t) / SR;
    return saw(p) * amp(t);
  });
}
const hiss = (seconds: number, amp: (t: number) => number) => make(seconds, (t) => noise() * amp(t));
/** A struck object: partials with their own decays. */
const struck = (seconds: number, parts: readonly (readonly [freq: number, gain: number, decay: number])[]) =>
  make(seconds, (t) => {
    let v = 0;
    for (const [f, g, d] of parts) v += sin(TAU * f * t) * g * exp(-t * d);
    return v;
  });

/** Plucked string, after Karplus and Strong: something between a pipa and a banjo with a grudge. */
function pluck(f: number, seconds: number, bright: number, damp: number): Wave {
  // the loop filter holds each sample back a little, which would leave the high notes flat
  const n = SR / f - 0.39;
  const len = floor(n);
  const frac = n - len;
  const line = new Float32Array(len + 2);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last += (noise() - last) * bright;
    line[i] = last;
  }
  // plucked near the bridge: thin and urgent
  const at = floor(len * 0.13);
  const src = line.map((x, i) => x - (line[(i + len - at) % len] ?? 0) * 0.85);
  const out = new Float32Array(ceil(seconds * SR));
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    let x: number;
    if (i < len) x = src[i]!;
    else {
      const a = out[i - len]!;
      const b = i - len - 1 >= 0 ? out[i - len - 1]! : 0;
      lp += (a * (1 - frac) + b * frac - lp) * 0.72;
      x = lp * damp;
    }
    out[i] = x;
  }
  return out;
}

/** Fast string bow on one note: the sound of being nearly late. */
const tremolo = (f: number, seconds: number, rate: number) => {
  const raw = make(seconds, (t) => {
    let v = 0;
    for (const d of [0.994, 1, 1.0063, 2.004]) v += saw(f * d * t) * (d > 1.9 ? 0.35 : 0.5);
    const beat = (t * rate) % 1;
    return v * (0.35 + 0.65 * exp(-beat * 2.4)) + noise() * 0.05;
  });
  return filter(filter(raw, 'hp', f * 0.9), 'lp', 4200, 0.9);
};

/** Reverb: a room made of noise. Returns left and right. */
export function room(seconds: number, dark: number): [Wave, Wave] {
  const one = () => filter(make(seconds, (t) => noise() * pow(1 - t / seconds, 2) * exp((-t * 4) / seconds)), 'lp', (t) => dark * (1 - 0.6 * (t / seconds)));
  return [one(), one()];
}

export type Instrument =
  | 'kick' | 'taiko' | 'drum' | 'snare' | 'clap' | 'wood' | 'tock' | 'hat' | 'open' | 'clank' | 'bass' | 'pluck' | 'hipluck' | 'stab' | 'honk' | 'type' | 'ratchet' | 'heart' | 'ding'
  | 'cymbal' | 'gong' | 'impact' | 'riser' | 'drone' | 'strings' | 'hum' | 'keys';

/** What the drummer, and everyone else, has to hand. */
export const INSTRUMENTS: Record<Instrument, () => Wave> = {
  kick: () => level(drive(mix([sweep(0.26, (t) => 48 + 190 * exp(-t * 46), (t) => exp(-t * 15)), 1], [filter(hiss(0.02, (t) => exp(-t * 320)), 'hp', 1500), 0.5]), 2.6), 0.95),
  taiko: () => {
    const skin = make(0.95, (t) => {
      const p = t + 0.012 * (1 - exp(-t * 30));
      return sin(TAU * 68 * p) * exp(-t * 4.6) + 0.55 * sin(TAU * 108 * p) * exp(-t * 8) + 0.32 * sin(TAU * 141 * p) * exp(-t * 12) + 0.2 * sin(TAU * 187 * p) * exp(-t * 17);
    });
    return level(drive(mix([skin, 1], [filter(hiss(0.16, (t) => exp(-t * 42)), 'lp', 950), 1.5], [filter(hiss(0.05, (t) => exp(-t * 130)), 'bp', 2400, 1.2), 0.7]), 1.7), 0.95);
  },
  drum: () => level(drive(mix([sweep(0.3, (t) => 172 + 90 * exp(-t * 40), (t) => exp(-t * 15)), 1], [sweep(0.2, (t) => 290 + 60 * exp(-t * 40), (t) => exp(-t * 24)), 0.45], [filter(hiss(0.07, (t) => exp(-t * 85)), 'bp', 2100, 0.9), 0.8]), 1.8), 0.9),
  snare: () => level(drive(mix([filter(hiss(0.24, (t) => exp(-t * 21)), 'hp', 1300), 0.85], [sweep(0.14, (t) => 182 + 120 * exp(-t * 60), (t) => exp(-t * 27)), 0.95], [filter(hiss(0.03, (t) => exp(-t * 160)), 'bp', 3400, 0.8), 0.9]), 1.9), 0.9),
  clap: () => level(filter(make(0.26, (t) => {
    let e = t > 0.027 ? exp(-(t - 0.027) * 24) : 0;
    for (const d of [0, 0.010, 0.019]) if (t >= d) e += 0.75 * exp(-(t - d) * 210);
    return noise() * e;
  }), 'bp', 1550, 0.8), 0.85),
  wood: () => level(mix([struck(0.11, [[1040, 1, 72], [1610, 0.55, 95], [2730, 0.2, 140]]), 1], [filter(hiss(0.008, (t) => exp(-t * 500)), 'hp', 2500), 0.35]), 0.85),
  tock: () => level(mix([struck(0.09, [[760, 1, 80], [1890, 0.5, 120], [3120, 0.25, 170]]), 1], [filter(hiss(0.006, (t) => exp(-t * 600)), 'hp', 3000), 0.6]), 0.85),
  hat: () => level(filter(make(0.075, (t) => (noise() * 0.7 + 0.3 * sign(sin(TAU * 5230 * t) * sin(TAU * 7411 * t))) * exp(-t * 62)), 'hp', 7200), 0.7),
  open: () => level(filter(make(0.26, (t) => (noise() * 0.6 + 0.4 * sign(sin(TAU * 5230 * t) * sin(TAU * 7411 * t))) * exp(-t * 13)), 'hp', 6400), 0.7),
  clank: () => level(drive(mix([struck(0.5, [[318, 0.7, 11], [823, 0.9, 14], [1291, 0.7, 17], [2189, 0.6, 22], [3407, 0.45, 30], [4733, 0.3, 42]]), 1], [filter(hiss(0.03, (t) => exp(-t * 130)), 'hp', 1800), 1]), 1.6), 0.85),
  bass: () => {
    const raw = make(0.55, (t) => (saw(55 * t) * 0.62 + saw(55.32 * t) * 0.4 + 0.75 * sin(TAU * 55 * t) + 0.35 * sign(sin(TAU * 27.5 * t))) * exp(-t * 4.6));
    return level(drive(filter(raw, 'lp', (t) => 190 + 1750 * exp(-t * 17), 1.5), 2.9), 0.92);
  },
  pluck: () => level(filter(pluck(293.66, 0.7, 0.78, 0.9935), 'hp', 240), 0.9, 0.05),
  hipluck: () => level(filter(pluck(587.33, 0.55, 0.9, 0.9915), 'hp', 420), 0.85, 0.05),
  stab: () => {
    const raw = make(0.42, (t) => {
      let v = 0;
      for (const f of [146.83, 174.61, 220, 293.66]) v += saw(f * t) + saw(f * 1.007 * t + 0.3);
      return v * exp(-t * 9);
    });
    return level(drive(filter(raw, 'lp', (t) => 500 + 4200 * exp(-t * 15), 1.1), 1.7), 0.9);
  },
  // a taxi, and it has had enough: two notes that were never meant to go together
  honk: () => level(drive(filter(make(0.3, (t) => [146.83, 174.61].reduce((v, f) => v + saw(f * t) + 0.6 * saw(f * 1.004 * t), 0) * min(1, t * 90) * min(1, (0.3 - t) * 30)), 'bp', 880, 0.6), 1.5), 0.8),
  type: () => level(mix([filter(hiss(0.03, (t) => exp(-t * 190)), 'bp', 3300, 1.4), 1], [struck(0.04, [[410, 0.8, 120], [1230, 0.5, 170]]), 0.8], [filter(hiss(0.03, (t) => exp(-t * 260)), 'bp', 5200, 2), 0.7, 0.021]), 0.8),
  ratchet: () => level(filter(hiss(0.02, (t) => exp(-t * 380)), 'bp', 5200, 2.2), 0.6),
  heart: () => level(drive(mix([sweep(0.3, (t) => 41 + 38 * exp(-t * 30), (t) => exp(-t * 14)), 1], [sweep(0.3, (t) => 38 + 30 * exp(-t * 30), (t) => exp(-t * 14)), 0.72, 0.17]), 2), 0.95),
  ding: () => level(struck(0.9, [[1864.7, 1, 6], [3729, 0.4, 9], [5610, 0.22, 15], [7480, 0.1, 22]]), 0.7),
  cymbal: () => level(mix([filter(hiss(1.5, (t) => exp(-t * 3.4) * (1 - 0.5 * exp(-t * 90))), 'hp', 3400), 1], [struck(1.5, [[417, 0.25, 5], [1171, 0.35, 4], [2633, 0.35, 5], [4180, 0.3, 6], [5893, 0.25, 7]]), 0.6]), 0.8),
  gong: () => level(make(3.4, (t) => {
    let v = 0;
    // the shimmer swells after the blow, as it does on a real one
    for (const [f, g, d, b] of [[82, 1, 1.1, 0], [121, 0.8, 1.3, 0], [167, 0.7, 1.5, 0.05], [239, 0.6, 1.7, 0.1], [348, 0.5, 2, 0.18], [521, 0.45, 2.4, 0.26], [777, 0.35, 2.9, 0.33], [1163, 0.25, 3.6, 0.38]] as const) v += sin(TAU * f * (1 + 0.012 * exp(-t * 3)) * t) * g * exp(-t * d) * (b ? 1 - exp(-t / b) : 1);
    return v + noise() * 0.12 * exp(-t * 5);
  }), 0.95),
  impact: () => level(drive(mix([sweep(1.5, (t) => 33 + 95 * exp(-t * 17), (t) => exp(-t * 3.1)), 1.15], [INSTRUMENTS.taiko(), 0.7], [filter(hiss(0.7, (t) => exp(-t * 9)), 'lp', (t) => 300 + 5000 * exp(-t * 16)), 0.8]), 1.9), 0.98),
  riser: () => level(mix(
    [filter(hiss(2.6, (t) => pow(t / 2.6, 2.4)), 'bp', (t) => 260 * pow(26, t / 2.6), 1.6), 1],
    [filter(make(2.6, (t) => saw(73.4 * pow(4, t / 2.6) * t * 0.5) * pow(t / 2.6, 2)), 'lp', 2400), 0.35]), 0.85),
  drone: () => {
    // two bars, and its ends meet
    const len = (60 / 184) * 8;
    return level(filter(make(len, (t) => {
      let v = 0;
      for (const [k, g] of [[1, 1], [1.5, 0.45], [2, 0.4]] as const) for (const d of [-1, 0, 1]) v += saw((Math.round(73.42 * k * len + d) / len) * t) * g;
      return v * (0.8 + 0.2 * sin((TAU * 2 * t) / len));
    }), 'lp', 330, 0.8), 0.6, 0.001);
  },
  strings: () => {
    const len = (60 / 184) * 4;
    return level(tremolo(Math.round(587.33 * len) / len, len, 16 / len), 0.7, 0.002);
  },
  // an empty building. Each one fades in while the last one fades out, a bar later, so that it never stops
  hum: () => {
    const bar = (60 / 72) * 4;
    const fade = (x: number) => pow(0.5 - 0.5 * Math.cos(Math.PI * min(1, max(0, x))), 0.7);
    return level(filter(make(bar * 1.5, (t) => {
      let v = 0;
      for (const [f, g] of [[73.42, 1], [110.13, 0.5], [146.83, 0.3]] as const) for (const d of [0.9975, 1.0021]) v += saw(f * d * t) * g;
      return v * fade((t / bar) * 2) * fade(3 - (t / bar) * 2);
    }), 'lp', (t) => 310 + 70 * sin(TAU * 0.31 * t), 0.9), 0.6, 0.001);
  },
  // an upright piano with a blanket over it, so as not to wake anybody
  keys: () => level(mix([make(2.6, (t) => {
    let v = 0;
    for (const [k, g, d] of [[1, 1, 1.5], [2.001, 0.5, 2.3], [3.003, 0.24, 3.4], [4.008, 0.13, 4.8], [5.015, 0.07, 6.5]] as const) v += (sin(TAU * 293.66 * k * t) + 0.6 * sin(TAU * 294.13 * k * t + 0.4)) * g * exp(-t * d);
    return v * min(1, t * 260);
  }), 1], [filter(hiss(0.06, (t) => exp(-t * 75)), 'lp', 700), 1.4]), 0.8, 0.3),
};

const whoosh = (seconds: number, from: number, to: number, q = 1.1) =>
  filter(hiss(seconds, (t) => pow(sin(Math.PI * min(1, t / seconds)), 1.4)), 'bp', (t) => from * pow(to / from, t / seconds), q);
const thud = (seconds: number, f: number, d: number) => mix([sweep(seconds, (t) => f * (0.45 + 0.55 * exp(-t * 34)), (t) => exp(-t * d)), 1], [filter(hiss(seconds, (t) => exp(-t * d * 3.4)), 'lp', 1100), 0.8]);
const beep = (f: number, seconds: number, gap = 0) => shape(make(seconds, (t) => (sin(TAU * f * t) + 0.25 * sin(TAU * f * 3 * t))), (t) => (t < seconds - gap ? 1 : 0) * min(1, t * 400) * min(1, max(0, seconds - gap - t) * 300));
const horn = (freqs: readonly number[], seconds: number) =>
  filter(make(seconds, (t) => freqs.reduce((v, f) => v + saw(f * t) + 0.6 * saw(f * 1.004 * t), 0) * min(1, t * 60) * min(1, (seconds - t) * 26)), 'bp', 900, 0.5);

/** One-shots. Names match `Sfx`. */
export const EFFECTS: Record<string, () => Wave> = {
  step: () => level(mix([sweep(0.08, (t) => 60 + 70 * exp(-t * 60), (t) => exp(-t * 46)), 0.8], [filter(hiss(0.05, (t) => exp(-t * 95)), 'bp', 1700, 0.8), 0.9]), 0.6),
  jump: () => level(mix([whoosh(0.24, 380, 2100, 1.3), 1], [sweep(0.13, (t) => 150 + 900 * t, (t) => exp(-t * 20)), 0.35]), 0.7),
  land: () => level(drive(thud(0.24, 150, 15), 1.7), 0.85),
  slide: () => level(filter(make(0.52, (t) => noise() * exp(-t * 4) * (0.6 + 0.4 * noise()) * min(1, t * 60)), 'bp', (t) => 2300 - 2400 * t, 0.9), 0.75),
  lane: () => level(whoosh(0.15, 900, 2600, 1.2), 0.6),
  tick: () => level(struck(0.32, [[1174.7, 1, 13], [2349.3, 0.45, 19], [3535, 0.2, 30], [5870, 0.1, 48]]), 0.7),
  coffee: () => level(mix(
    [filter(make(0.24, (t) => noise() * (0.5 + 0.5 * sin(TAU * 31 * t)) * sin((Math.PI * t) / 0.24)), 'bp', (t) => 700 + 5200 * t, 3), 0.8],
    ...[0, 3, 7, 10, 12, 15, 19, 24].map((n, i) => [filter(make(0.5, (t) => (saw(293.66 * pow(2, n / 12) * t) + saw(295.4 * pow(2, n / 12) * t)) * exp(-t * 9)), 'lp', 5200), 0.42, 0.2 + i * 0.041] as const),
    [sweep(0.8, (t) => 36 + 30 * t, (t) => sin(Math.PI * min(1, t / 0.8))), 0.9, 0.18]), 0.9),
  close: () => level(mix([whoosh(0.26, 3800, 620, 1.7), 1], [struck(0.4, [[2793, 0.7, 11], [4186, 0.5, 13], [6271, 0.3, 18]]), 0.34, 0.02]), 0.75),
  trip: () => level(drive(mix([thud(0.2, 170, 18), 1], [thud(0.2, 130, 18), 0.8, 0.11], [filter(sweep(0.36, (t) => 620 * exp(-t * 4.4), (t) => exp(-t * 5)), 'lp', 1800), 0.4, 0.01], [filter(hiss(0.2, (t) => exp(-t * 16)), 'bp', 2700, 0.8), 0.6, 0.1]), 1.6), 0.9),
  crash: () => level(drive(mix([thud(0.6, 120, 6), 1.1], [INSTRUMENTS.clank(), 0.75], [INSTRUMENTS.clank(), 0.4, 0.07], [filter(hiss(0.7, (t) => exp(-t * 7)), 'hp', 900), 0.65], [INSTRUMENTS.wood(), 0.5, 0.16], [INSTRUMENTS.wood(), 0.35, 0.27]), 1.9), 0.98),
  bump: () => level(drive(mix([thud(0.22, 200, 17), 1], [filter(hiss(0.08, (t) => exp(-t * 55)), 'bp', 1900, 0.8), 0.6]), 1.5), 0.85),
  bowl: () => level(drive(mix([INSTRUMENTS.wood(), 0.9], [INSTRUMENTS.tock(), 0.8, 0.035], [INSTRUMENTS.wood(), 0.6, 0.075], [INSTRUMENTS.clank(), 0.5, 0.02], [thud(0.3, 160, 11), 1], [INSTRUMENTS.tock(), 0.4, 0.13]), 1.5), 0.95),
  // two bells and a hammer that will not stop
  bell: () => level(make(2.2, (t) => {
    const p = (t * 25) % 1;
    const which = floor(t * 25) % 2;
    let v = 0;
    for (const [f, g, d] of [[2093, 1, 5], [3301, 0.8, 7], [5148, 0.6, 9], [7030, 0.35, 13]] as const) v += sin(TAU * f * (which ? 1.055 : 1) * t) * g * exp(-p * d * 0.3);
    return v * (0.55 + 0.45 * exp(-p * 7)) + noise() * 0.5 * exp(-p * 22);
  }), 0.6, 0.03),
  slam: () => level(drive(mix([thud(0.3, 190, 12), 1], [filter(hiss(0.05, (t) => exp(-t * 90)), 'bp', 1600, 0.7), 1.1], [struck(0.7, [[2093, 0.3, 9], [3301, 0.22, 12]]), 0.5, 0.01]), 1.7), 0.98),
  door: () => level(drive(mix([thud(0.55, 105, 7), 1.2], [filter(hiss(0.12, (t) => exp(-t * 36)), 'bp', 850, 0.7), 1], [struck(0.4, [[233, 0.5, 9], [571, 0.4, 13], [1240, 0.2, 20]]), 0.6]), 1.8), 0.98),
  horn: () => level(drive(horn([369.99, 466.16], 0.55), 1.5), 0.8),
  train: () => {
    const rush = filter(hiss(3.4, (t) => pow(sin((Math.PI * t) / 3.4), 1.5)), 'lp', (t) => 280 + 1500 * pow(sin((Math.PI * t) / 3.4), 2));
    const parts: [Wave, number, number][] = [[rush, 1.5, 0]];
    for (let i = 0; i < 9; i++) for (const d of [0, 0.075]) parts.push([INSTRUMENTS.clank(), 0.34 * sin((Math.PI * (i + 0.6)) / 9.4), 0.25 + i * 0.33 + d]);
    return level(drive(mix(...parts), 1.4), 0.95, 0.2);
  },
  beep: () => level(mix([beep(1760, 0.09), 1], [beep(2349, 0.26), 1, 0.095]), 0.6, 0.05),
  stamp: () => level(drive(mix([thud(0.4, 135, 10), 1.3], [filter(hiss(0.07, (t) => exp(-t * 60)), 'bp', 1200, 0.7), 1.2], [INSTRUMENTS.tock(), 0.4, 0.004]), 2.1), 0.98),
  cut: () => level(mix([filter(hiss(0.09, (t) => exp(-t * 48)), 'bp', 2600, 0.6), 1], [sweep(0.12, (t) => 95 * exp(-t * 7) + 34, (t) => exp(-t * 22)), 0.9]), 0.8),
  whoosh: () => level(whoosh(0.46, 260, 3300, 0.9), 0.85),
  gate: () => level(mix([beep(1318.5, 0.11, 0.04), 1], [beep(1318.5, 0.11, 0.04), 1, 0.12], [beep(1318.5, 0.11, 0.04), 1, 0.24], [beep(1046.5, 0.24, 0.02), 1, 0.36]), 0.5),
  splash: () => level(filter(hiss(0.4, (t) => exp(-t * 11) * min(1, t * 90)), 'bp', (t) => 2600 - 3000 * t, 0.7), 0.7),
  crank: () => level(mix([struck(0.7, [[2637, 1, 8], [4214, 0.5, 11], [6370, 0.25, 16]]), 0.8], [struck(0.6, [[2637, 1, 8], [4214, 0.5, 11]]), 0.7, 0.13], [filter(make(0.5, (t) => noise() * ((t * 38) % 1 < 0.16 ? 1 : 0) * exp(-t * 3)), 'bp', 4800, 1.4), 0.7]), 0.7),
  clock: () => INSTRUMENTS.tock(),
  late: () => level(mix([INSTRUMENTS.gong(), 1], [INSTRUMENTS.impact(), 0.9], [filter(sweep(1.5, (t) => 300 * exp(-t * 2.3), (t) => exp(-t * 1.8)), 'lp', 900), 0.4]), 0.98, 0.3),
  pulse: () => level(drive(sweep(0.8, (t) => 30 + 46 * exp(-t * 5), (t) => sin(Math.PI * min(1, t / 0.8 + 0.05)) * exp(-t * 2.4)), 1.8), 0.95),
  go: () => level(mix([INSTRUMENTS.stab(), 1], [INSTRUMENTS.cymbal(), 0.4]), 0.9),
  // five floors of air going past her ears, and her coat with it
  fall: () => level(mix(
    [filter(make(1.2, (t) => noise() * pow(t / 1.2, 1.7) * (0.72 + 0.28 * sin(TAU * (14 * t + 7 * t * t)))), 'bp', (t) => 210 * pow(13, t / 1.2), 0.9), 1],
    [filter(hiss(1.2, (t) => pow(t / 1.2, 2.2)), 'lp', (t) => 120 + 420 * (t / 1.2)), 1.2]), 0.9, 0.012),
  // two feet and a school bag on a stone floor, and then the bits of the floor
  thump: () => level(drive(mix(
    [thud(0.8, 88, 5.5), 1.35], [filter(hiss(0.5, (t) => exp(-t * 9)), 'lp', (t) => 420 + 3600 * exp(-t * 22)), 0.9], [filter(hiss(0.06, (t) => exp(-t * 70)), 'bp', 1900, 0.8), 1],
    ...[0.09, 0.14, 0.17, 0.25, 0.31, 0.42, 0.55].map((at, i) => [INSTRUMENTS[i % 3 ? 'wood' : 'tock'](), 0.24 - i * 0.026, at] as const)), 1.9), 0.98),
  // the one she was supposed to be on: through the gears, and round the corner
  depart: () => {
    const rev = (t: number) => (t < 0.62 ? 44 + 52 * (t / 0.62) : t < 1.3 ? 58 + 40 * ((t - 0.62) / 0.68) : 66 + 22 * (t - 1.3));
    const far = (t: number) => exp(-t * 1.5) * min(1, t * 30);
    return level(drive(mix(
      [filter(sawn(2.3, rev, (t) => far(t)), 'lp', (t) => 300 + 900 * exp(-t * 1.6), 0.8), 1],
      [filter(sawn(2.3, (t) => rev(t) * 2.01, (t) => far(t) * 0.5), 'bp', 420, 0.9), 0.8],
      [filter(make(2.3, (t) => noise() * far(t) * (0.6 + 0.4 * sin(TAU * rev(t) * 0.5 * t))), 'bp', (t) => 260 + 700 * exp(-t * 2), 0.7), 1.1]), 1.5), 0.85, 0.3);
  },
  // eleven tons of it, and a stop that nobody had told the driver about
  brake: () => level(mix(
    [filter(make(0.62, (t) => (saw((2140 - 420 * t) * t) + 0.7 * saw((2171 - 395 * t) * t) + 0.5 * noise()) * min(1, t * 24) * pow(max(0, 1 - t / 0.62), 0.7) * (0.7 + 0.3 * sin(TAU * 31 * t))), 'bp', 2500, 2.2), 1],
    [filter(hiss(0.62, (t) => min(1, t * 20) * exp(-t * 4)), 'lp', 420), 1.3]), 0.7, 0.05),
  // air, and then both halves of a door
  hiss: () => level(mix([filter(hiss(0.5, (t) => min(1, t * 160) * exp(-t * 8)), 'hp', 2600), 1], [thud(0.2, 150, 18), 0.8, 0.13], [INSTRUMENTS.clank(), 0.3, 0.14]), 0.8),
  // her feet on the roof of a bus, and there is nothing much under that but other people
  tin: () => level(drive(mix([struck(0.2, [[92, 1, 20], [171, 0.8, 26], [259, 0.5, 33], [548, 0.3, 52], [1130, 0.14, 80]]), 1], [filter(hiss(0.05, (t) => exp(-t * 105)), 'bp', 1500, 0.8), 0.6]), 1.4), 0.7),
  // a lid that has not been opened since they built it. It goes as far as it will go, and then it has to stop
  hatch: () => level(drive(mix(
    [thud(0.4, 165, 11), 1.1], [struck(0.7, [[207, 0.8, 9], [413, 0.7, 11], [897, 0.45, 15], [1723, 0.3, 21], [2890, 0.18, 30]]), 0.8], [filter(hiss(0.09, (t) => exp(-t * 50)), 'bp', 1900, 0.8), 1],
    [struck(0.6, [[184, 1, 9], [389, 0.7, 12], [811, 0.45, 17], [1607, 0.2, 24]]), 0.7, 0.15], [INSTRUMENTS.clank(), 0.4, 0.152], [thud(0.25, 120, 15), 0.6, 0.15]), 1.8), 0.97),
  // pigeons, all at once, and not two of them in time
  flap: () => level(filter(make(1.3, (t) => {
    let v = 0;
    for (const [rate, at, g] of [[14.5, 0, 1], [13.1, 0.03, 0.8], [15.8, 0.07, 0.8], [12.2, 0.11, 0.6]] as const) if (t > at) v += g * pow(abs(sin(Math.PI * rate * (t - at))), 4) * exp(-(t - at) * 2.9) * min(1, (t - at) * 60);
    return noise() * v;
  }), 'bp', (t) => 1250 + 900 * exp(-t * 4), 0.8), 0.7, 0.08),
  // seven bicycles, one after another, and every one of them has a bell
  clatter: () => level(drive(mix(
    [thud(0.3, 170, 13), 0.8], [INSTRUMENTS.clank(), 0.8], [filter(hiss(0.1, (t) => exp(-t * 40)), 'hp', 2400), 0.5],
    ...[0.09, 0.16, 0.24, 0.31, 0.39, 0.47, 0.56].flatMap((at, i) => [[INSTRUMENTS.clank(), 0.5 - 0.04 * i, at] as const, [filter(hiss(0.05, (t) => exp(-t * 80)), 'bp', 3100 + 300 * (i % 3), 0.9), 0.5 - 0.05 * i, at] as const]),
    ...[0.11, 0.34, 0.5].map((at, i) => [struck(0.5, [[2489 + 190 * i, 1, 9], [4020 + 260 * i, 0.5, 12]]), 0.2, at] as const)), 1.5), 0.92, 0.05),
  // four strokes to a beat, there and back again
  brush: () => level(filter(make(0.32, (t) => noise() * pow(Math.abs(sin((Math.PI * t) / 0.0815)), 0.7) * (0.6 + 0.4 * noise())), 'bp', (t) => (floor(t / 0.0815) % 2 ? 3100 : 4300), 1.2), 0.6),

  // ---------------------------------------------------------------- after nine

  // a ton of paper, uphill
  roll: () => {
    const going = (t: number) => min(1, t * 3) * min(1, (2.4 - t) * 1.6);
    return level(mix(
      [filter(make(2.4, (t) => noise() * (0.55 + 0.45 * sin(TAU * 1.9 * t - 1)) * going(t)), 'lp', 210), 1.6],
      [filter(make(2.4, (t) => noise() * pow(max(0, sin(TAU * 1.9 * t) * sin(TAU * 7.3 * t)), 3) * going(t)), 'bp', 2900, 0.8), 0.5]), 0.9, 0.05);
  },
  // and a hundred sheets of it in the air
  paper: () => level(filter(make(0.9, (t) => noise() * pow(abs(sin(TAU * (15 - 7 * t) * t)), 2.2) * exp(-t * 3.6) * min(1, t * 80)), 'bp', (t) => 4600 - 2200 * t, 0.7), 0.75, 0.05),
  // it never goes in the first time
  key: () => level(mix(
    ...[0, 0.06, 0.15].map((d, i) => [mix([struck(0.06, [[2960, 1, 90], [4410, 0.6, 120], [6120, 0.3, 160]]), 0.5], [filter(hiss(0.04, (t) => exp(-t * 110)), 'bp', 4200, 1.2), 0.5]), 0.5 + 0.1 * i, d] as const),
    [struck(0.2, [[412, 0.9, 38], [1480, 0.8, 60], [2790, 0.5, 90]]), 1, 0.3], [filter(hiss(0.03, (t) => exp(-t * 160)), 'bp', 2400, 0.9), 0.7, 0.3], [struck(0.16, [[362, 0.8, 42], [1210, 0.6, 70]]), 0.8, 0.37]), 0.7),
  // a hinge that somebody ought to see to
  latch: () => level(mix(
    [struck(0.2, [[290, 1, 32], [870, 0.7, 52], [1930, 0.4, 90]]), 1], [filter(hiss(0.05, (t) => exp(-t * 90)), 'bp', 1700, 0.8), 0.7],
    [filter(sawn(0.55, (t) => 210 + 170 * t + 14 * sin(TAU * 9 * t), (t) => pow(sin(Math.PI * min(1, t / 0.55)), 1.5)), 'bp', 1150, 3.5), 0.4, 0.05]), 0.7),
  flick: () => level(mix([struck(0.05, [[2350, 1, 130], [3820, 0.6, 180], [5300, 0.3, 240]]), 0.7], [struck(0.09, [[236, 1, 70], [610, 0.6, 95]]), 0.8, 0.004], [struck(0.04, [[2810, 1, 170], [4300, 0.5, 220]]), 0.4, 0.034]), 0.75),
  // one syllable, and every vowel there is
  mew: () => {
    const n = 0.46;
    const open = (t: number) => sin(Math.PI * min(1, t / n));
    const raw = sawn(n, (t) => 600 + 250 * sin(Math.PI * pow(t / n, 0.8)) - 90 * (t / n), (t) => pow(open(t), 0.8));
    return level(mix([filter(raw, 'bp', (t) => 620 + 620 * open(t), 3.2), 1], [filter(raw, 'bp', (t) => 1500 + 1100 * open(t), 5), 0.6], [filter(raw, 'lp', 700), 0.3]), 0.6, 0.06);
  },
  // in, and out
  purr: () => {
    const raw = make(1.9, (t) => noise() * exp(-((t * 25) % 1) * 6) * pow(abs(sin((Math.PI * t) / 0.95)), 0.6) * (t < 0.95 ? 1 : 0.75));
    return level(mix([filter(raw, 'lp', 460), 1], [filter(raw, 'bp', 150, 1.4), 1.4]), 0.7, 0.1);
  },
  // a very small foot
  pad: () => level(mix([sweep(0.13, (t) => 115 + 150 * exp(-t * 60), (t) => exp(-t * 32)), 1], [filter(hiss(0.05, (t) => exp(-t * 80)), 'lp', 1500), 0.5]), 0.6),
};
