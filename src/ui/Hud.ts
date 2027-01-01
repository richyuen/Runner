import './hud.css';
import type { Action } from '../core/Input';
import { clamp, lerp, Rng } from '../core/math';

/** How one day ended: seconds in hand, or null for late. */
export interface DayRecord {
  day: number;
  spare: number | null;
}

export interface LateReport {
  days: readonly DayRecord[];
  day: number;
  dist: number;
  score: number;
  best: number;
  better: boolean;
  /** Where the day came to an end, as in "Day 3 ended on the bus." */
  where: string;
}

const STOPS = 6;
/** In hundredths of a second. */
const HOUR = 360000;
const WEEKDAYS = '一二三四五六';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 21.5 13h-6v8.5h-7V13h-6z"/></svg>';
const TURN = { up: 0, right: 90, down: 180, left: 270 } as const;
const MOVES = { up: 'Jump', down: 'Slide', left: 'Left', right: 'Right' } as const;
const count = (n: number) => Math.floor(n).toLocaleString('en-US');

/** One pass of a wide, nearly dry brush: solid in the middle, frayed at both ends. */
function brush(seed: number): string {
  const r = new Rng(seed);
  const n = 11;
  const p: string[] = [];
  const at = (x: number, y: number) => p.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  for (let i = 0; i <= 9; i++) at(lerp(9, 191, i / 9), r.range(1.2, 4));
  for (let i = 0; i < n; i++) {
    const y = lerp(4, 56, i / n);
    at(r.range(190, 200), y + 1);
    at(r.range(180, 189), y + 3.4);
  }
  for (let i = 9; i >= 0; i--) at(lerp(9, 191, i / 9), r.range(56, 58.8));
  for (let i = n - 1; i >= 0; i--) {
    const y = lerp(4, 56, i / n);
    at(r.range(11, 20), y + 3.4);
    at(r.range(0, 10), y + 1);
  }
  // where the bristles ran out of ink
  const dry = Array.from({ length: 7 }, () => {
    const right = r.chance(0.5);
    const y = r.range(7, 53);
    const a = right ? r.range(150, 172) : r.range(6, 14);
    const b = a + r.range(14, 26);
    return `M${a} ${y}L${b} ${y - 0.5}L${b} ${y + 0.5}Z`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60" preserveAspectRatio="none"><path fill="#14171a" fill-rule="evenodd" d="M${p.join('L')}Z${dry}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const TEMPLATE = /* html */ `
<svg class="defs" aria-hidden="true"><defs>
  <filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.03 0.045" numOctaves="3" seed="4"/>
    <feDisplacementMap in="SourceGraphic" scale="11" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="worn" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="3" seed="9" result="n"/>
    <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5.3" result="m"/>
    <feComposite in="SourceGraphic" in2="m" operator="in"/>
  </filter>
</defs></svg>

<div class="top">
  <div class="where">
    <span class="day inked">Day 1</span>
    <svg class="line" viewBox="0 0 132 16" aria-hidden="true"><path class="bed" d="M8 8H124"/><path class="rail" d="M8 8H124"/><path class="done" d="M8 8H8"/><g class="stops"></g><circle class="me" cx="8" cy="8" r="5.4"/></svg>
  </div>
  <div class="clock slab" role="timer" aria-label="Time"><span class="face"></span><span class="count inked"></span></div>
  <div class="points">
    <span class="score inked">0</span>
    <span class="flow"><b class="mult inked">x1</b><i class="bar"><i></i></i></span>
  </div>
</div>

<div class="slam" aria-hidden="true"><span class="glyph" lang="zh"></span><span class="word inked"></span></div>
<div class="pops" aria-live="off"></div>
<div class="hint" hidden><span class="cap"></span><span class="act inked"></span></div>
<p class="pass inked" hidden><span class="keys">Space to skip</span><span class="taps">Tap to skip</span></p>
<button class="hold" type="button" data-act="pause" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg></button>

<section class="title" hidden>
  <p class="premise inked">It is 8:59:30. Work starts at nine.</p>
  <p class="press slab"><span class="keys">Press space to run</span><span class="taps">Tap to run</span></p>
  <p class="legend inked keys"><span class="caps"></span>Jump <span class="caps"></span>Slide <span class="caps"></span>Change lane</p>
  <p class="legend inked taps">Tap to jump, swipe down to slide, swipe sideways to change lane</p>
  <p class="best inked"></p>
</section>

<section class="result" hidden>
  <div class="verdict"><span class="glyph" lang="zh"></span><span class="word inked"></span><span class="note inked"></span></div>
  <div class="card">
    <header><span lang="zh">考勤卡</span><span>Attendance card</span></header>
    <ol></ol>
    <dl></dl>
  </div>
  <p class="press slab"><span class="keys">Press space to run again</span><span class="taps">Tap to run again</span></p>
</section>

<section class="pause" hidden aria-label="Paused">
  <h2 class="inked">Paused</h2>
  <button type="button" data-act="pause">Keep running</button>
  <button type="button" data-act="restart">Start over</button>
</section>

<div class="switches">
  <button type="button" data-act="mute"></button>
  <button type="button" data-act="calm" title="A steadier camera, and no flashes"></button>
</div>
`;

/** Everything drawn over the picture. The game tells it what is true; it decides how to say so. */
export class Hud {
  /** Buttons speak the same language as keys. */
  onAction: (a: Action) => void = () => {};
  /** Set for reduced motion: things appear rather than fly. */
  calm = false;
  private slabs = [brush(5), brush(23), brush(71)];
  private boilT = 0;
  private boilI = 0;
  private digits: HTMLElement[] = [];
  private cs = -1;
  private sec = -1;
  private shown = { score: -1, mult: 1, day: 0, x: -9, bar: -1 };
  private hinted = '';
  private pops: HTMLElement;
  /** On the title, how far down the page a notch reaches, and where the words begin, from 0 to 1. Between them is room for the letters. */
  notch = 0;
  words = 1;

  constructor(readonly el: HTMLElement) {
    el.innerHTML = TEMPLATE;
    this.pops = this.q('.pops');
    const face = this.q('.face');
    for (const c of '08:59:30.00') {
      const s = document.createElement(c === ':' || c === '.' ? 'i' : 'b');
      s.textContent = c;
      face.append(s);
      if (s.tagName === 'B') this.digits.push(s);
    }
    // the hundredths are only there to be frightening
    this.digits.slice(-2).forEach((d) => d.classList.add('small'));
    this.q('.stops').innerHTML = Array.from({ length: STOPS }, (_, i) => `<circle cx="${this.stopX(i)}" cy="8" r="3.4"/>`).join('');
    const cap = (way: keyof typeof TURN) => `<span class="cap" style="--turn:${TURN[way]}deg">${ARROW}</span>`;
    const caps = el.querySelectorAll('.legend .caps');
    caps[0]!.innerHTML = cap('up');
    caps[1]!.innerHTML = cap('down');
    caps[2]!.innerHTML = cap('left') + cap('right');
    // a thumb in a hurry: straight after a swipe the browser may never get round to a click
    let held = -1e9;
    this.q('.hold').addEventListener('pointerdown', (e) => {
      if ((e as PointerEvent).pointerType !== 'touch') return;
      held = e.timeStamp;
      this.onAction('pause');
    });
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!b || (b.classList.contains('hold') && e.timeStamp - held < 900)) return;
      b.blur();
      this.onAction(b.dataset.act as Action);
    });
    this.touch(matchMedia('(pointer: coarse)').matches);
    this.boil();
    // the page changes size, and so do the words, with a best score or a slow font
    const watch = new ResizeObserver(() => this.measure());
    watch.observe(el);
    watch.observe(this.q('.title'));
  }

  private measure() {
    const top = this.q('.premise').getBoundingClientRect().top;
    if (top <= 0) return;
    this.notch = this.q('.top').offsetTop / this.el.clientHeight;
    this.words = top / this.el.clientHeight;
  }

  private q<T extends Element = HTMLElement>(s: string): T {
    return this.el.querySelector<T>(s)!;
  }

  private stopX(i: number) {
    return lerp(8, 124, i / (STOPS - 1));
  }

  /** Fingers or keys: decides which instructions are shown. */
  touch(on: boolean) {
    this.el.classList.toggle('touch', on);
  }

  settings(muted: boolean, calm: boolean) {
    this.calm = calm;
    this.q('[data-act=mute]').textContent = muted ? 'Sound off' : 'Sound on';
    this.q('[data-act=calm]').textContent = calm ? 'Calm on' : 'Calm off';
    this.q('[data-act=mute]').setAttribute('aria-pressed', String(!muted));
    this.q('[data-act=calm]').setAttribute('aria-pressed', String(calm));
  }

  private show(sel: string, on: boolean) {
    this.q(sel).toggleAttribute('hidden', !on);
  }

  // ---------------------------------------------------------------- while running

  /** What the clock says, in hundredths since midnight. */
  private tell(t: number) {
    const text = [Math.floor(t / HOUR) % 24, Math.floor(t / 6000) % 60, Math.floor(t / 100) % 60, t % 100].map((n) => String(n).padStart(2, '0')).join('');
    this.digits.forEach((d, i) => {
      if (d.textContent !== text[i]) d.textContent = text[i]!;
    });
    this.digits[0]!.hidden = text[0] === '0';
  }

  /** `left` is how long it is until nine o'clock. */
  clock(left: number, running: boolean) {
    const cs = Math.max(0, Math.floor(left * 100 + 1e-6));
    this.el.classList.add('on');
    if (cs === this.cs) return;
    this.cs = cs;
    this.tell(9 * HOUR - cs);
    const low = cs < 1000;
    this.el.classList.toggle('low', low);
    const sec = Math.ceil(cs / 100);
    if (sec === this.sec) return;
    this.sec = sec;
    const c = this.q('.count');
    c.textContent = low && cs > 0 ? String(sec) : '';
    if (low && running && !this.calm) {
      this.q('.face').animate([{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1)' });
      c.animate([{ transform: 'scale(1.7)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' });
    }
  }

  /** After work nobody counts the seconds: only what day it is, what time, and how far it is to her bed. */
  evening(on: boolean) {
    this.el.classList.toggle('evening', on);
    this.cs = this.sec = -1;
    if (!on) return this.show('.pass', false);
    this.el.classList.add('on');
    this.el.classList.remove('low');
    this.q('.count').textContent = '';
  }

  /** Any time of day, in hours. */
  hour(h: number) {
    this.tell(Math.floor((((h % 24) + 24) % 24) * 60) * 6000);
  }

  /** That there is no need to watch all of it. */
  pass(on: boolean) {
    this.show('.pass', on);
  }

  /** `flow` is how far she is towards the next step of the multiplier, 0..1. */
  score(n: number, mult: number, day: number, flow = 0) {
    const s = this.shown;
    const v = Math.floor(n / 10) * 10;
    if (v !== s.score) this.q('.score').textContent = count((s.score = v));
    if (day !== s.day) this.q('.day').textContent = `Day ${(s.day = day)}`;
    if (mult !== s.mult) {
      const m = this.q('.mult');
      m.textContent = `x${mult}`;
      m.classList.toggle('hot', mult > 1);
      if (!this.calm) m.animate(mult > s.mult ? [{ transform: 'scale(1.8) rotate(-8deg)' }, { transform: 'none' }] : [{ transform: 'translateX(-9px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
      s.mult = mult;
    }
    const b = Math.round(flow * 24);
    if (b !== s.bar) this.q('.bar i').style.transform = `scaleX(${(s.bar = b) / 24})`;
  }

  /** Where she is on the way to work: which leg, and how far along it. */
  progress(leg: number, k: number) {
    const x = Math.round(lerp(this.stopX(leg), leg < STOPS - 1 ? this.stopX(leg + 1) : 131, clamp(k)) * 4) / 4;
    if (x === this.shown.x) return;
    this.shown.x = x;
    this.q('.me').setAttribute('cx', String(x));
    this.q('.done').setAttribute('d', `M8 8H${Math.min(x, 124)}`);
    this.el.querySelectorAll('.stops circle').forEach((c, i) => c.classList.toggle('past', this.stopX(i) <= x + 0.1));
  }

  /** Seen from the side there is something to watch all the way across the middle of the page: the small print keeps out of it. */
  side(on: boolean) {
    this.el.classList.toggle('side', on);
  }

  /** A word as tall as the screen, on one side of whoever is in the middle of it. Upright there are no sides, and it goes to the foot of the page. */
  slam(glyph: string, word: string, side: 'left' | 'right', t = 0.62) {
    const s = this.q('.slam');
    s.classList.toggle('right', side === 'right');
    this.q('.slam .glyph').textContent = glyph;
    this.q('.slam .word').textContent = word;
    for (const a of s.getAnimations()) a.cancel();
    s.animate(
      this.calm
        ? [{ opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0.9, offset: 0.7 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: 'scale(1.9) rotate(-7deg)', easing: 'cubic-bezier(.1,.8,.2,1)' },
            { opacity: 1, transform: 'scale(1) rotate(-4deg)', offset: 0.2, easing: 'linear' },
            { opacity: 1, transform: 'scale(.96) rotate(-4deg)', offset: 0.84, easing: 'ease-in' },
            { opacity: 0, transform: 'scale(1.35) rotate(-3deg)' },
          ],
      { duration: t * 1000 },
    );
  }

  pop(text: string, kind: 'good' | 'bad' | 'time' = 'good') {
    const p = document.createElement('span');
    p.className = `pop inked ${kind}`;
    p.textContent = text;
    this.pops.append(p);
    while (this.pops.childElementCount > 7) this.pops.firstElementChild!.remove();
    const lean = (Math.random() - 0.5) * 8;
    const still = this.calm;
    const go = (frames: Keyframe[], ms: number) => {
      p.animate(still ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }] : frames, { duration: ms, fill: 'forwards' }).onfinish = () => p.remove();
    };
    if (kind === 'time') {
      // time goes where time is kept
      const top = innerHeight * 0.08;
      go([
        { transform: 'translate(-50%, 0) scale(.6)', opacity: 1, easing: 'cubic-bezier(.2,1.6,.4,1)' },
        { transform: `translate(-50%, ${innerHeight * -0.02}px) scale(1.15)`, opacity: 1, offset: 0.22, easing: 'cubic-bezier(.7,0,.9,.6)' },
        { transform: `translate(-50%, ${top - p.offsetTop}px) scale(.55)`, opacity: 0.9 },
      ], 520);
      if (!still) this.q('.face').animate([{ transform: 'none' }, { transform: 'translateY(-.06em) scale(1.08)', offset: 0.3 }, { transform: 'none' }], { duration: 220, delay: 480 });
    } else if (kind === 'bad') {
      go([
        { transform: 'translate(-50%, -.3em) scale(1.7) rotate(5deg)', opacity: 1, easing: 'cubic-bezier(.1,.8,.2,1)' },
        { transform: 'translate(-50%, 0) scale(1) rotate(-3deg)', opacity: 1, offset: 0.12, easing: 'linear' },
        { transform: 'translate(-50%, 0) scale(1) rotate(-3deg)', opacity: 1, offset: 0.6, easing: 'ease-in' },
        { transform: 'translate(-50%, 2.4em) scale(.9) rotate(9deg)', opacity: 0 },
      ], 900);
      if (!still) this.q('.clock').animate([{ transform: 'translateX(-.8em)' }, { transform: 'translateX(.6em)' }, { transform: 'translateX(-.3em)' }, { transform: 'none' }], { duration: 260 });
    } else {
      p.style.top = `calc(var(--pop) - ${(this.pops.querySelectorAll('.good').length - 1) * 1.25}em)`;
      go([
        { transform: `scale(1.9) rotate(${lean * 2}deg)`, opacity: 1, easing: 'cubic-bezier(.1,.8,.2,1)' },
        { transform: `scale(1) rotate(${lean}deg)`, opacity: 1, offset: 0.14, easing: 'linear' },
        { transform: `translate(.3em, -.1em) scale(1) rotate(${lean}deg)`, opacity: 1, offset: 0.7, easing: 'ease-in' },
        { transform: `translate(2.4em, -.3em) scale(.92) rotate(${lean}deg)`, opacity: 0 },
      ], 720);
    }
  }

  /** What to do about the next thing, and whether it is time to do it. */
  hint(way: keyof typeof TURN | null, now = true) {
    const what = way ? way + now : '';
    if (what === this.hinted) return;
    const same = !!way && this.hinted.startsWith(way);
    this.hinted = what;
    this.show('.hint', !!way);
    this.q('.hint').classList.toggle('now', now);
    if (!way || same) return;
    const cap = this.q('.hint .cap');
    cap.innerHTML = ARROW;
    cap.style.setProperty('--turn', `${TURN[way]}deg`);
    this.q('.hint .act').textContent = MOVES[way];
  }

  // ---------------------------------------------------------------- screens

  title(on: boolean, best: { score: number; day: number }) {
    this.show('.title', on);
    this.el.classList.toggle('titled', on);
    if (!on) return;
    this.el.classList.remove('on', 'low');
    this.q('.best').textContent = best.score > 0 ? `Best ${count(best.score)}, day ${best.day}` : '';
    this.measure();
  }

  paused(on: boolean) {
    this.show('.pause', on);
    this.el.classList.toggle('held', on);
  }

  private card(days: readonly DayRecord[], lines: readonly (readonly [string, string])[]) {
    const list = this.q('.card ol');
    list.replaceChildren();
    const week = days.slice(-STOPS);
    for (let i = 0; i < STOPS; i++) {
      const d = week[i];
      const li = document.createElement('li');
      li.classList.toggle('blank', !d);
      const day = d?.day ?? (week[week.length - 1]?.day ?? 0) + i - week.length + 1;
      const add = (cls: string, text: string, lang?: string) => {
        const s = document.createElement('span');
        s.className = cls;
        s.textContent = text;
        if (lang) s.lang = lang;
        li.append(s);
        return s;
      };
      add('num', WEEKDAYS[(day - 1) % 6]!, 'zh');
      add('name', `Day ${day}`);
      if (d) {
        const cs = Math.floor((d.spare ?? 0) * 100);
        const s = 6000 - cs;
        add('at', d.spare === null ? '9:00:00' : `8:59:${String(Math.floor(s / 100) % 60).padStart(2, '0')}`);
        const st = add(`stamp${d.spare === null ? ' late' : ''}`, d.spare === null ? '迟到' : '准时', 'zh');
        st.style.setProperty('--tilt', `${((day * 37) % 13) - 6}deg`);
        if (i === week.length - 1) st.classList.add('new');
      }
      list.append(li);
    }
    const dl = this.q('.card dl');
    dl.replaceChildren();
    for (const [k, v] of lines) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      dl.append(dt, dd);
    }
  }

  private verdict(kind: 'late' | 'fine', glyph: string, word: string, note: string) {
    const r = this.q('.result');
    r.classList.toggle('fine', kind === 'fine');
    this.q('.verdict .glyph').textContent = glyph;
    this.q('.verdict .word').textContent = word;
    this.q('.verdict .note').textContent = note;
    this.show('.result', true);
    this.show('.hold', false);
    this.el.classList.toggle('over', kind === 'late');
  }

  late(r: LateReport) {
    this.card(r.days, [
      ['Score', count(r.score)],
      [r.better ? 'New best' : 'Best', count(r.best)],
      ['Distance', `${count(r.dist)} m`],
      ['Attendance bonus', '¥0'],
    ]);
    this.verdict('late', '迟到', 'Late', r.where);
  }

  onTime(days: readonly DayRecord[], spare: number, bonus: number, score: number) {
    this.card(days, [['Score', count(score)]]);
    // nobody is counting any more
    this.q('.count').textContent = '';
    this.sec = -1;
    this.verdict('fine', '准时', 'On time', `${spare.toFixed(1)} s to spare\nBonus ${count(bonus)}`);
  }

  /** A punch card with both kinds of stamp, as good as unseen, while the game is loading. A browser takes its time over the first one, and that would be while it slides in. */
  rehearse(on: boolean) {
    this.el.classList.toggle('rehearsing', on);
    const week = [{ day: 1, spare: 9 }, { day: 2, spare: null }];
    if (on) this.onTime(week, 9, 900, 900);
    else this.clear();
  }

  /** Back to a clean page, ready to run. */
  clear() {
    this.show('.result', false);
    this.show('.hold', true);
    this.show('.title', false);
    this.hint(null);
    this.evening(false);
    this.pops.replaceChildren();
    this.el.classList.remove('over', 'low', 'titled');
  }

  // ---------------------------------------------------------------- the hand that drew it

  update(dt: number) {
    if (this.calm) return;
    this.boilT += dt;
    if (this.boilT < 0.115) return;
    this.boilT = 0;
    this.boil();
  }

  private boil() {
    this.boilI = (this.boilI + 1) % this.slabs.length;
    const s = this.el.style;
    s.setProperty('--slab', this.slabs[this.boilI]!);
    s.setProperty('--bx', `${((this.boilI * 7) % 3) - 1}px`);
    s.setProperty('--by', `${((this.boilI * 5) % 3) - 1}px`);
  }
}
