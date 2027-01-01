import type { Instrument } from './dsp';
import type { Section } from './Sound';

/** The film's pulse, near enough. */
export const BPM = 184;
export const BEAT = 60 / BPM;
/** One sixteenth note: everything is written on this grid. */
export const SIXTEENTH = BEAT / 4;

/**
 * One line of the drum machine. A string is a bar of sixteen: X loud, x normal, g barely there.
 * For anything with a pitch it is sixteen numbers (semitones above the root) and dots.
 */
interface Part {
  i: Instrument;
  p: string | readonly string[];
  v: number;
  pan?: number;
  /** How much of it goes into the echo. */
  wet?: number;
  /** Bar at which it joins in, and the one it is gone by. */
  from?: number;
  to?: number;
  /** Cuts the note off after this many sixteenths. */
  len?: number;
}

interface Song {
  /** Semitones above D. */
  root: number;
  /** Beats a minute, where nobody is in a hurry. */
  bpm?: number;
  /** Low-pass over the whole band, in Hz: what the walls let through. */
  tone: number;
  /** Everything at once on the first beat. */
  hit?: number;
  parts: readonly Part[];
  /** Key changes as it goes on. */
  lift?: (bar: number) => number;
  /** Gets louder from the first step to the last. */
  swell?: boolean;
}

/** Tuning of each pitched sample relative to D. */
const TUNED: Partial<Record<Instrument, number>> = { bass: 5, pluck: 0, hipluck: 0, stab: 0, honk: 0, keys: 0 };
/** What the evening goes by. */
export const SLOW_BPM = 72;

export const SONGS: Record<Section, Song | null> = {
  none: null,

  // a clock, a long way off, and a morning that has not started yet
  title: {
    root: 0, tone: 9000,
    parts: [
      { i: 'tock', p: 'x.......g.......', v: 0.34, wet: 0.35 },
      { i: 'taiko', p: ['X...............', '................', 'X.....x.........', '................'], v: 0.62, wet: 0.3 },
      { i: 'drone', p: ['x...............', '................'], v: 0.36 },
      { i: 'hipluck', p: ['. . . . . . . . . . . . . . . .', '. . . . 12 . . 10 . . 7 . . . . .', '. . . . . . . . . . . . . . . .', '. . . . 5 . . 7 . . 3 . 0 . . .'], v: 0.3, wet: 0.75, pan: 0.2 },
    ],
  },

  wake: { root: 0, tone: 14000, parts: [{ i: 'tock', p: 'X...x...X...x...', v: 1.1, wet: 0.1 }] },

  // three bars: toothbrush, then nothing but the clock while she is in the air, and from where she lands to the door
  rush: {
    root: 0, tone: 14000, swell: true,
    parts: [
      { i: 'snare', p: ['g.g.g.g.x.x.X...', '............ggxx', '.....gxxXXXXXX..'], v: 0.72 },
      { i: 'kick', p: ['X...x...X...x...', '................', 'X.....X.X.X.X...'], v: 0.95 },
      { i: 'drum', p: ['x..x..x.x..xx...', '................', 'X....x.xxxxxxx..'], v: 0.6, pan: -0.3 },
      { i: 'riser', p: ['X...............', '................', '................'], v: 0.62 },
      { i: 'bass', p: ['0 . 0 . 0 . 0 . 1 . 1 . 1 . . .', '. . . . . . . . . . . . . . . .', '0 . . . . . 3 . 5 . 5 . 6 6 . .'], v: 0.72, len: 1.6 },
      { i: 'wood', p: ['x.x.x.x.x.x.x...', '................', '......x.x.x.x...'], v: 0.34, pan: 0.3 },
      { i: 'tock', p: ['................', 'X...x...X...x...', '................'], v: 0.8, wet: 0.4 },
      { i: 'impact', p: ['................', '................', 'X...............'], v: 0.85, wet: 0.15 },
      { i: 'cymbal', p: ['................', '................', 'X...............'], v: 0.36, wet: 0.15 },
    ],
  },

  // two bars between one leg and the next. Whoever comes in late hears only the end of it, and it always ends on the first beat of what follows
  dash: {
    root: 0, tone: 14000, swell: true,
    parts: [
      { i: 'tock', p: ['X...x...X...x...', 'X.x.x.x.X.x.x...'], v: 0.9, wet: 0.2 },
      { i: 'heart', p: ['X.......X.......', '................'], v: 0.9 },
      { i: 'taiko', p: ['X.......x..x....', 'X..x..X..x......'], v: 0.7, len: 2.4 },
      { i: 'riser', p: ['......X.........', '................'], v: 0.66 },
      { i: 'bass', p: ['0 . . . . . . . 0 . . . 1 . . .', '0 . 0 . 1 . 1 . 3 . 5 . 6 . . .'], v: 0.74, len: 1.6 },
      { i: 'wood', p: ['........x.x.x.x.', 'x.xxx.xxx.xxx...'], v: 0.36, pan: 0.3 },
      { i: 'kick', p: ['................', 'X...X...X.X.X...'], v: 0.95 },
      { i: 'snare', p: ['............g.g.', 'g.g.x.x.xxXXX...'], v: 0.76 },
      { i: 'drum', p: ['................', '....x.x.xxxxx...'], v: 0.6, pan: -0.3 },
    ],
  },

  street: {
    root: 0, tone: 16000, hit: 1,
    parts: [
      { i: 'kick', p: ['X..x..x...x..x..', 'X..x..x...x.xx..', 'X..x..x...x..x..', 'X.x...x.x.x.x.xx'], v: 1 },
      { i: 'snare', p: ['....X..g.g..X..g', '....X..g.g..X..g', '....X..g.g..X..g', '....X..g.g.xXgXX'], v: 0.78 },
      { i: 'hat', p: 'x.xgx.xgx.xgx.xg', v: 0.34, pan: 0.18 },
      { i: 'taiko', p: ['X...............', '......x.........', 'X...............', '........x.x.x.x.'], v: 0.75, from: 2, len: 2.2 },
      { i: 'wood', p: ['..x..x....x..x..', '..x..x....x..xx.'], v: 0.4, pan: -0.35, wet: 0.12 },
      { i: 'bass', p: ['0 . . 0 . 0 3 . 0 . . 0 . 6 5 3', '0 . . 0 . 0 3 . 5 . 5 . 3 . 0 -2', '0 . . 0 . 0 3 . 0 . . 0 . 6 5 3', '0 . . 0 . 0 3 . 6 . 5 . 3 5 3 0'], v: 0.8, len: 1.7 },
      { i: 'pluck', p: ['12 . 10 12 . 7 . 10 12 . 15 . 12 10 7 5', '12 . 10 12 . 7 . 10 15 . 17 . 15 12 10 7'], v: 0.5, from: 2, pan: 0.25, wet: 0.14 },
      { i: 'open', p: ['..............x.', '................'], v: 0.34, from: 4, pan: -0.2 },
    ],
  },

  // everything gallops
  bike: {
    root: 2, tone: 18000, hit: 1,
    parts: [
      { i: 'kick', p: ['X...X...X...X...', 'X...X...X...X.x.'], v: 1 },
      { i: 'snare', p: ['..g.X..g..g.X.g.', '..g.X..g..g.X.gX'], v: 0.8 },
      { i: 'hat', p: 'x.xxx.xxx.xxx.xx', v: 0.32, pan: 0.2 },
      { i: 'open', p: '..x...x...x...x.', v: 0.26, pan: -0.25 },
      { i: 'ratchet', p: 'xgxgxgxgxgxgxgxg', v: 0.3, pan: -0.4 },
      { i: 'drum', p: ['X.....x.....x...', 'x.....x...x.x.x.'], v: 0.55, from: 2, pan: 0.3 },
      { i: 'bass', p: ['0 . 0 0 . 0 0 . 0 . 0 0 3 . 5 .', '0 . 0 0 . 0 0 . -2 . -2 -2 3 . 6 5'], v: 0.8, len: 1.4 },
      { i: 'hipluck', p: ['0 3 5 7 10 7 5 3 0 3 5 7 12 10 7 5', '0 3 5 7 10 12 10 7 15 12 10 7 5 3 0 -2'], v: 0.34, from: 1, pan: 0.3, wet: 0.16 },
      { i: 'pluck', p: ['12 . . . . . . . 10 . . . . . . .', '7 . . . . . . . 10 . 12 . 15 . . .'], v: 0.42, from: 3, pan: -0.2, wet: 0.2 },
    ],
  },

  // nothing in the street moves but her, so the street plays along: sheet metal under her feet, and everybody's horn
  bus: {
    root: -2, tone: 17000, hit: 1,
    parts: [
      { i: 'kick', p: ['X..x..x...x..x..', 'X..x..x...x.x.x.'], v: 1 },
      { i: 'snare', p: ['....X..g.g..X..g', '....X..g.g..X.gx', '....X..g.g..X..g', '....X..g.x.xX.xx'], v: 0.76 },
      { i: 'clank', p: ['x.x...x.x.x...x.', 'x.x...x.x.x.x.xx'], v: 0.24, pan: -0.38, wet: 0.06 },
      { i: 'hat', p: 'xgxgxgxgxgxgxgxg', v: 0.3, pan: 0.2 },
      { i: 'honk', p: ['. . . . . . 12 . 12 . . . . . . .', '. . . . . . 12 . 12 . . 15 . . 12 .', '. . . . . . 12 . 12 . . . . . . .', '. . . 17 . . 15 . 12 . . 12 . 12 . .'], v: 0.34, from: 1, pan: 0.28, len: 1.3, wet: 0.14 },
      { i: 'honk', p: ['. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . 7 .'], v: 0.2, from: 3, pan: -0.6, len: 1.1, wet: 0.3 },
      { i: 'taiko', p: ['X...............', '......x...x.....'], v: 0.66, from: 2, len: 2.2 },
      { i: 'bass', p: ['0 . 0 . . 0 . 3 . 0 . . 1 . 0 -2', '0 . 0 . . 0 . 3 . 5 . 3 . 1 . -2'], v: 0.84, len: 1.6 },
      { i: 'pluck', p: ['12 . . 13 . . 12 . . 7 . . 8 . . 7', '12 . . 13 . . 15 . . 13 . . 12 . 8 7'], v: 0.44, from: 3, pan: -0.2, wet: 0.16 },
    ],
  },

  // tiles, echo, and a train you can hear but not see
  station: {
    root: 0, tone: 15000, hit: 1,
    parts: [
      { i: 'kick', p: ['X..x..X..x..X.x.', 'X..x..X..x..X.xx'], v: 1 },
      { i: 'snare', p: ['....X.......X...', '....X.......X..x'], v: 0.72, wet: 0.45 },
      { i: 'clank', p: ['..x.....x.x.....', '..x...x...x...x.'], v: 0.36, pan: 0.45, wet: 0.5 },
      { i: 'tock', p: 'x...x...x...x...', v: 0.44, pan: -0.25, wet: 0.2 },
      { i: 'wood', p: '..x...x...x...x.', v: 0.4, pan: 0.25, wet: 0.2 },
      { i: 'hat', p: 'xgxgxgxgxgxgxgxg', v: 0.28 },
      { i: 'bass', p: ['0 . 0 . 3 . 0 . 0 . 5 . 3 . 0 -2', '0 . 0 . 3 . 0 . 6 . 5 . 3 . 5 7'], v: 0.82, len: 1.6 },
      { i: 'pluck', p: ['12 . . 15 . . 17 . . 15 . . 12 . 10 .', '12 . . 15 . . 19 . . 17 . . 15 . 12 .'], v: 0.46, from: 2, wet: 0.5, pan: -0.15 },
      { i: 'taiko', p: ['X.......x.......', '........x..x..x.'], v: 0.7, from: 4, wet: 0.25, len: 2.2 },
    ],
  },

  // rail joints, and one note that will not resolve
  train: {
    root: 1, tone: 11000, hit: 1,
    parts: [
      { i: 'clank', p: 'X.x.....X.x.....', v: 0.42, pan: -0.2, wet: 0.12 },
      { i: 'kick', p: 'X...X...X...X...', v: 1 },
      { i: 'taiko', p: ['X..X..X..X..X.X.', 'X..X..X..X..XxXx'], v: 0.55, from: 1, len: 2.2 },
      { i: 'snare', p: ['....X..x....X..x', '....X..x....X.xX'], v: 0.72 },
      { i: 'hat', p: 'gxgxgxgxgxgxgxgx', v: 0.3, pan: 0.2 },
      { i: 'bass', p: ['0 0 . 0 0 . 0 0 . 0 0 . 1 1 . 1', '0 0 . 0 0 . 0 0 . 0 0 . 3 3 1 1'], v: 0.86, len: 1.2 },
      { i: 'strings', p: 'x...............', v: 0.2, from: 3 },
      { i: 'pluck', p: ['12 12 12 12 12 12 12 12 13 13 13 13 13 13 13 13', '12 12 12 12 12 12 12 12 15 15 15 15 13 13 13 13'], v: 0.34, from: 5, pan: 0.3, len: 1 },
    ],
  },

  // typing, and the key goes up every time you look at the clock
  office: {
    root: 3, tone: 17000, hit: 1, lift: (bar) => Math.min(5, Math.floor(bar / 2)),
    parts: [
      { i: 'type', p: ['x.xx.xxx.xx.x.xx', 'xx.x.xx.xxxx.x.x'], v: 0.5, pan: 0.4 },
      { i: 'type', p: ['.x..x...x..x.x..', '..x.x..x....x.x.'], v: 0.36, pan: -0.45 },
      { i: 'kick', p: ['X..x..X..x..X.x.', 'X..x..X.X.x.X.xx'], v: 1 },
      { i: 'snare', p: ['....X.......X...', '....X.......X.XX'], v: 0.78 },
      { i: 'tock', p: 'x...x...x...x...', v: 0.46 },
      { i: 'hat', p: 'x.xxx.xxx.xxx.xx', v: 0.28, pan: 0.15 },
      { i: 'bass', p: ['0 . 0 0 . 0 . 3 . 3 . 5 . 6 . 7', '0 . 0 0 . 0 . 3 . 6 . 5 . 3 . -2'], v: 0.82, len: 1.4 },
      { i: 'pluck', p: ['12 12 . 15 . 12 . 17 . 15 . 12 . 10 . 12', '12 12 . 15 . 12 . 18 . 17 . 15 . 12 . 10'], v: 0.5, from: 2, pan: -0.25, wet: 0.12 },
      { i: 'ding', p: ['................', '..............x.'], v: 0.3, pan: 0.5, wet: 0.2 },
      { i: 'taiko', p: ['X...............', '........X..X..X.'], v: 0.7, from: 4, len: 2.2 },
    ],
  },

  // the same day, from nine to six: it goes at less than half the speed, and weighs more
  grind: {
    root: 0, tone: 4800, bpm: SLOW_BPM,
    parts: [
      { i: 'hum', p: 'x...............', v: 0.5 },
      { i: 'tock', p: 'x...x...x...x...', v: 0.36, pan: -0.2, wet: 0.12 },
      { i: 'type', p: 'x.xx.xx.x.xx.x..', v: 0.3, pan: 0.35, to: 1 },
      { i: 'type', p: '.x..x..x..x...x.', v: 0.2, pan: -0.4, to: 1, wet: 0.1 },
      { i: 'bass', p: ['0 . . . . . . . 0 . . . . . . .', '0 . . . 0 . . . 0 . . . 1 . . .', '0 . 0 . 0 . 0 . 1 . 1 . 3 . 1 .'], v: 0.72, len: 1.5 },
      { i: 'taiko', p: ['................', 'X.......X.......', 'X...x...X...x.x.'], v: 0.62, wet: 0.12, len: 3 },
      { i: 'clank', p: ['................', '....x.......x...', '..x...x...x...x.'], v: 0.2, pan: 0.3, wet: 0.4 },
      { i: 'drum', p: ['................', '..........g.x.x.', 'x.gx..x.gx..x.xx'], v: 0.34, pan: -0.25 },
      { i: 'strings', p: 'x.....x.....x...', v: 0.1, from: 2 },
    ],
  },

  // nobody about. Every note has the street to itself
  night: {
    root: 0, tone: 9000, bpm: SLOW_BPM,
    parts: [
      { i: 'hum', p: 'x...............', v: 0.62 },
      { i: 'hipluck', p: ['. . . . 12 . . . . . 10 . . . . .', '7 . . . . . . 5 . . . 15 . . 14 .', '. . . . . . . . 3 . . . 0 . . .'], v: 0.34, wet: 0.85, pan: 0.15 },
      { i: 'keys', p: ['-12 . . . . . . . . . . . . . . .', '-12 . . . . . . . . . . . . . . .', '-12 . . . -11 . . . -9 . . . -11 . . .'], v: 0.3, wet: 0.4 },
      { i: 'taiko', p: ['................', '................', 'X.....g.x.......'], v: 0.62, wet: 0.35, len: 4 },
      { i: 'strings', p: ['................', '................', 'x.....x.....x...'], v: 0.13, wet: 0.2 },
    ],
  },

  // and then somebody is pleased to see her. It is in a major key, the only thing in the whole game that is
  home: {
    root: 0, tone: 12000, bpm: SLOW_BPM,
    parts: [
      { i: 'hum', p: ['................', 'x...............', 'x...............', '................'], v: 0.34 },
      {
        i: 'keys', v: 0.5, wet: 0.35, pan: 0.1,
        p: ['. 7 . 9 12 . 9 7 4 . . . 2 . 4 .', '2 . . . 12 . 11 . 9 . 16 . 14 . 12 .', '9 . 7 . . . . 12 . . . . . . . .', '. . . . . . . . . . . . . . . .'],
      },
      // when the lamp comes on, so does the rest of it
      { i: 'keys', v: 0.4, wet: 0.45, pan: 0.3, from: 1, p: ['. . . . . . . . . . . . . . . .', '. . . . . . . . 14 . 21 . 18 . 16 .', '14 . 11 . . . . 24 . . . . . . . .', '. . . . . . . . . . . . . . . .'] },
      { i: 'hipluck', v: 0.2, wet: 0.5, pan: -0.3, from: 1, p: ['. . . . . . . . . . . . . . . .', '. . . . . . . . . 9 12 16 . 7 11 14', '. 7 11 14 . 12 16 19 . . . . . . . .', '. . . . . . . . . . . . . . . .'] },
      {
        i: 'keys', v: 0.42, wet: 0.3, pan: -0.15,
        p: ['. . . . . . . . . . . . . . . .', '. . -12 . -5 . 4 . -15 . -8 . -5 . . .', '-19 . -12 . -5 . . -12 . . . . . . . .', '. . . . . . . . . . . . . . . .'],
      },
    ],
  },

  // nine o'clock and one second
  late: {
    root: 0, tone: 5200,
    parts: [
      { i: 'heart', p: 'X...............', v: 0.8 },
      { i: 'drone', p: ['x...............', '................'], v: 0.42 },
      { i: 'tock', p: 'x.......x.......', v: 0.28, wet: 0.4 },
      {
        i: 'hipluck', v: 0.32, wet: 0.8, from: 2, pan: -0.1,
        p: ['12 . . . . . 10 . . . . . 7 . . .', '5 . . . . . . . 3 . . . . . . .', '0 . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .'],
      },
    ],
  },
};

export interface Hit {
  i: Instrument;
  v: number;
  rate: number;
  pan: number;
  wet: number;
  /** Seconds, or 0 to let it ring. */
  len: number;
}

/** Desk settings: how loud each player is before anyone reads the score. */
const TRIM: Partial<Record<Instrument, number>> = { hum: 1, keys: 1, bass: 0.62, kick: 0.92, taiko: 0.8, hat: 2.6, open: 2.3, snare: 1.3, wood: 1.5, tock: 1.35, clap: 1.3, clank: 1.35, ratchet: 2.4, type: 1.7, pluck: 1.45, hipluck: 1.5, strings: 1.3, ding: 1.4, drum: 0.9, drone: 0.7 };

const LOUD: Record<string, number> = { X: 1, x: 0.72, g: 0.32 };
const cache = new Map<string, (string | null)[]>();
const cells = (bar: string) => {
  let c = cache.get(bar);
  if (!c) cache.set(bar, (c = (bar.includes(' ') ? bar.split(' ') : [...bar]).map((x) => (x === '.' ? null : x))));
  return c;
};

/** How long a sixteenth is in this one. */
export const grid = (name: Section) => 15 / (SONGS[name]?.bpm ?? BPM);

/** Everything that sounds on one sixteenth. `tension` is 0..1, `lift` transposes the lot. */
export function hitsAt(name: Section, step: number, tension: number, lift: number): Hit[] {
  const song = SONGS[name];
  if (!song) return [];
  const bar = Math.floor(step / 16);
  const at = step % 16;
  const key = song.root + lift + (song.lift?.(bar) ?? 0);
  const out: Hit[] = [];
  const add = (i: Instrument, v: number, semi = 0, pan = 0, wet = 0, len = 0) => out.push({ i, v: v * (TRIM[i] ?? 1), rate: Math.pow(2, semi / 12), pan, wet, len });
  if (step === 0 && song.hit) {
    add('impact', 0.95 * song.hit, 0, 0, 0.12);
    add('cymbal', 0.42 * song.hit, 0, 0.1, 0.15);
    add('stab', 0.4 * song.hit, key > 6 ? key - 12 : key, 0, 0.2);
  }
  const swell = song.swell ? 0.3 + 0.7 * Math.min(1, step / 28) : 1;
  for (const part of song.parts) {
    if (bar < (part.from ?? 0) || bar >= (part.to ?? Infinity)) continue;
    const list = typeof part.p === 'string' ? [part.p] : part.p;
    const c = cells(list[bar % list.length]!)[at];
    if (c === null || c === undefined) continue;
    const tuned = TUNED[part.i];
    const pitched = tuned !== undefined;
    // the first of each pair leans harder: it is what makes it run rather than march
    const accent = pitched ? (at % 4 === 0 ? 1 : at % 2 === 0 ? 0.86 : 0.76) : LOUD[c]!;
    add(part.i, part.v * accent * swell, pitched ? tuned + key + Number(c) : part.i === 'strings' || part.i === 'drone' || part.i === 'hum' ? key : 0, part.pan, part.wet, (part.len ?? 0) * grid(name));
  }
  if (tension > 0.02 && song.hit) {
    if (at % 2 === 0) add('wood', 0.55 * tension, at % 4 === 0 ? 5 : 0, at % 4 === 0 ? -0.5 : 0.5);
    if (at === 0) add('strings', 0.34 * tension, key, 0, 0.1);
    if (at % 8 === 0) add('heart', 0.7 * tension);
  }
  return out;
}
