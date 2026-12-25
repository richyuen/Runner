import { EFFECTS, INSTRUMENTS, room } from './dsp';

/** Works out every sound off the main thread and posts them one at a time, the ones needed first at the front. */
const post = (name: string, w: Float32Array) => (self as unknown as Worker).postMessage([name, w], [w.buffer]);

const FIRST = ['tock', 'taiko', 'drone', 'hipluck', 'bell', 'slam'];
const all: Record<string, () => Float32Array> = { ...INSTRUMENTS, ...EFFECTS };
for (const k of [...FIRST, ...Object.keys(all).filter((n) => !FIRST.includes(n))]) post(k, all[k]!());
const [l, r] = room(1.7, 5200);
post('room.l', l);
post('room.r', r);
