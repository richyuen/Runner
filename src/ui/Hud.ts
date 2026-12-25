/** Placeholder until the real overlay is in. */
export class Hud {
  constructor(readonly el: HTMLElement) {}
  clock(_left: number, _running: boolean) {}
  score(_n: number, _mult: number, _day: number) {}
  slam(_glyph: string, _word: string, _t?: number) {}
  pop(_text: string, _kind: 'good' | 'bad' | 'time' = 'good') {}
  hint(_way: string | null) {}
  title(_on: boolean, _best: unknown) {}
  paused(_on: boolean) {}
  late(_r: unknown) {}
  onTime(_day: number, _spare: number, _bonus: number) {}
  clear() {}
  update(_dt: number) {}
}
