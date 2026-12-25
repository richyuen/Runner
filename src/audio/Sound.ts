export type Section = 'title' | 'wake' | 'street' | 'bike' | 'bus' | 'station' | 'train' | 'office' | 'late' | 'none';
export type Sfx =
  | 'step' | 'jump' | 'land' | 'slide' | 'lane' | 'tick' | 'coffee' | 'close' | 'trip' | 'crash' | 'bump' | 'bowl' | 'bell' | 'slam' | 'door' | 'horn' | 'train'
  | 'beep' | 'stamp' | 'cut' | 'whoosh' | 'gate' | 'splash' | 'crank' | 'clock' | 'late' | 'pulse' | 'go';

/** What the game needs from the audio engine. */
export interface Sound {
  section(s: Section): void;
  sfx(name: Sfx, v?: number, pitch?: number): void;
  /** Muffles everything, 0..1: used when time slows. */
  muffle(v: number): void;
  /** 0..1, how desperate things are. */
  tension(v: number): void;
  /** Kill the music for a moment so a cut can land. */
  gap(seconds: number): void;
  /** Beats elapsed since the section began. */
  readonly beat: number;
}
