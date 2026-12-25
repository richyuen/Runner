export type Action = 'left' | 'right' | 'up' | 'down' | 'start' | 'pause' | 'mute' | 'calm' | 'restart';

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down', ShiftLeft: 'down',
  Enter: 'start', KeyR: 'start', KeyP: 'pause', Escape: 'pause', KeyM: 'mute', KeyC: 'calm',
};
/** How far a finger goes, in pixels, before it means something, and before it has clearly turned a corner. */
const SWIPE = 22;
const CORNER = 40;
/** How close to the side of the screen a browser may take a swipe for its own. */
const SIDE = 30;

/** Keyboard, swipe and gamepad, all reduced to one stream of discrete actions. */
export class Input {
  onAction: (a: Action) => void = () => {};
  /** Called on the first real gesture, when the browser will let audio start. */
  onGesture: () => void = () => {};
  /** Fingers or a mouse: decides which instructions to show. */
  onTouch: (on: boolean) => void = () => {};
  private pads = new Map<number, string>();

  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a || e.metaKey || e.ctrlKey || e.altKey) return;
      // a focused button keeps its own keys
      if (document.activeElement instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return this.onGesture();
      e.preventDefault();
      if (e.repeat) return;
      this.onGesture();
      this.onTouch(false);
      this.onAction(a);
    });
    // Buttons in the overlay count as a gesture too. Not every browser lets sound start from the same event:
    // phones may want the finger to have left the glass
    for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => this.onGesture());
    // Safari takes a swipe in from the side to mean "back", and would leave the game in the middle of a run
    el.addEventListener('touchstart', (e) => {
      const at = e.changedTouches[0]!.clientX;
      if (e.cancelable && (at < SIDE || at > innerWidth - SIDE)) e.preventDefault();
    }, { passive: false });
    let id = -1;
    let x = 0;
    let y = 0;
    let last: Action | null = null;
    el.addEventListener('pointerdown', (e) => {
      this.onTouch(e.pointerType === 'touch');
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      last = null;
      this.onGesture();
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x;
      const dy = e.clientY - y;
      const most = Math.max(Math.abs(dx), Math.abs(dy));
      if (most < (last ? CORNER : SWIPE)) return;
      const way: Action = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (way !== last) {
        // thumbs travel in arcs: only a definite change of direction is a second move
        if (last && most < 1.7 * Math.min(Math.abs(dx), Math.abs(dy))) return;
        last = way;
        this.onAction(way);
      }
      // one swipe is one move, however long it is
      x = e.clientX;
      y = e.clientY;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!last) this.onAction('start');
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', () => (id = -1));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Gamepads have no events; call once a frame. */
  poll() {
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue;
      const b = (i: number) => p.buttons[i]?.pressed;
      const now =
        b(14) || (p.axes[0] ?? 0) < -0.6 ? 'left' : b(15) || (p.axes[0] ?? 0) > 0.6 ? 'right' : b(0) || b(12) || (p.axes[1] ?? 0) < -0.7 ? 'up' : b(1) || b(13) || (p.axes[1] ?? 0) > 0.7 ? 'down' : b(9) ? 'start' : '';
      if (now && now !== this.pads.get(p.index)) {
        this.onGesture();
        this.onAction(now as Action);
      }
      this.pads.set(p.index, now);
    }
  }
}
