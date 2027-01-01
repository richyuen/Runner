export type Section = 'title' | 'wake' | 'rush' | 'street' | 'bike' | 'bus' | 'station' | 'train' | 'office' | 'dash' | 'late' | 'grind' | 'night' | 'home' | 'none';
export type Sfx =
  | 'step' | 'jump' | 'land' | 'slide' | 'lane' | 'tick' | 'coffee' | 'close' | 'trip' | 'crash' | 'bump' | 'bowl' | 'bell' | 'slam' | 'door' | 'horn' | 'train'
  | 'beep' | 'stamp' | 'cut' | 'whoosh' | 'gate' | 'splash' | 'crank' | 'clock' | 'late' | 'pulse' | 'go' | 'brush' | 'fall' | 'thump'
  | 'depart' | 'clatter' | 'brake' | 'hiss' | 'tin' | 'hatch' | 'flap'
  | 'type' | 'roll' | 'paper' | 'key' | 'latch' | 'flick' | 'mew' | 'purr' | 'pad';

/** What the game needs from the audio engine. */
export interface Sound {
  /** Start a piece of music, normally from its first beat. `lift` raises it by some semitones; `from` is in sixteenths. */
  section(s: Section, lift?: number, from?: number): void;
  sfx(name: Sfx, v?: number, pitch?: number): void;
  /** Muffles everything, 0..1: used when time slows. */
  muffle(v: number): void;
  /** 0..1, how desperate things are. */
  tension(v: number): void;
  /** Kill the music for a moment so a cut can land. */
  gap(seconds: number): void;
  mute(on: boolean): void;
  /** Hold the music, and later carry on from the same note. */
  pause(on: boolean): void;
}
