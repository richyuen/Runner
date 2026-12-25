import { Engine } from './audio/Engine';
import { Input } from './core/Input';
import { Game } from './game/Game';
import type { ZoneId } from './game/zones';
import { Assets } from './render/Assets';
import { Pipeline } from './render/Pipeline';
import { Hud } from './ui/Hud';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const pipe = new Pipeline(canvas);
const assets = new Assets();
const base = import.meta.env.BASE_URL + 'assets/';
const [rig] = await Promise.all([assets.rig(base + 'runner.glb'), ...['street', 'people', 'transit', 'office', 'cuts'].map((k) => assets.kit(`${base}${k}.glb`))]);

const audio = new Engine();
audio.prepare();
const input = new Input(canvas);
const hud = new Hud(document.getElementById('ui')!);
const game = new Game(assets, rig, pipe, hud, audio, input);

const fit = () => {
  pipe.resize(innerWidth, innerHeight, devicePixelRatio);
  game.rig.resize(innerWidth / innerHeight);
};
addEventListener('resize', fit);
fit();
input.onGesture = () => audio.unlock();
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (game.state === 'run' || game.state === 'cut')) game.setPaused(true);
  audio.hidden(document.hidden);
});
game.toTitle();

if (import.meta.env.DEV || q.has('dev')) {
  // hooks for tools/playtest
  Object.assign(window, { __game: game });
  if (q.has('seed')) game.seed = +q.get('seed')!;
  if (q.has('auto')) game.auto = true;
  if (q.has('zone')) game.warp(q.get('zone') as ZoneId, +(q.get('day') ?? 1));
  if (q.has('go')) game.begin();
  if (q.has('left')) game.left = +q.get('left')!;
}
if (!q.has('manual')) {
  let last = performance.now();
  const loop = (t: number) => {
    game.update(Math.min(0.05, (t - last) / 1000));
    last = t;
    game.draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
(window as unknown as { __ready: boolean }).__ready = true;
