import { Cat } from './actors/Cat';
import { Hand } from './actors/Hand';
import { Engine } from './audio/Engine';
import { Input } from './core/Input';
import { Game } from './game/Game';
import type { ZoneId } from './game/zones';
import { Assets } from './render/Assets';
import { Governor } from './render/Governor';
import { Pipeline } from './render/Pipeline';
import { Hud } from './ui/Hud';

/** Changes whenever a model does; see vite.config.ts. */
declare const __MODELS__: string;

/** What she does not need until she gets to work, or until after that. It can come while she is on her way there. */
const LATER = ['arrive', 'evening', 'staff', 'home'];

const wait = document.getElementById('wait')!;

async function start() {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const pipe = new Pipeline(canvas);
  const assets = new Assets();
  const base = import.meta.env.BASE_URL + 'assets/';
  const at = (kit: string) => `${base}${kit}.glb?${__MODELS__}`;
  // the words come with the picture, not after it (and if they never do, the game can be played without)
  const fonts = Promise.all(['Anton', 'Huangyou'].map((f) => document.fonts.load(`20px ${f}`))).catch(() => {});
  const [rig, hand] = await Promise.all([assets.rig(at('runner')), assets.rig(at('hand')), ...['face', 'street', 'people', 'transit', 'office', 'side', 'cuts', 'roofs'].map((k) => assets.kit(at(k))), fonts]);

  const audio = new Engine();
  audio.prepare();
  const input = new Input(canvas);
  const hud = new Hud(document.getElementById('ui')!);
  const game = new Game(assets, rig, new Hand(hand), pipe, hud, audio, input);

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
  // give the browser a frame between places, so the loading screen keeps moving. A page that nobody is looking at does not get any
  for (const _ of game.warm()) await new Promise((r) => (requestAnimationFrame(r), setTimeout(r, 50)));
  game.toTitle();

  const q = new URLSearchParams(location.search);
  const rest = Promise.all([assets.rig(at('cat')), ...LATER.map((k) => assets.kit(at(k)))]).then(([cat]) => {
    game.cat = new Cat(cat);
    for (const n of ['press', 'smile', 'sleep'] as const) game.hero.learn(n, assets.get(`face_${n}`));
  });
  // without it there are no evenings, and the game goes straight on to the next day
  rest.catch((e: unknown) => console.warn(e));
  if (q.has('evening')) await rest;
  if (import.meta.env.DEV || q.has('dev')) hooks(game, q);
  const open = () => {
    wait.remove();
    Object.assign(window, { __ready: true });
  };
  if (q.has('manual')) open();
  else {
    const governor = new Governor(pipe, fit);
    let last = performance.now();
    const loop = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      game.update(Math.min(0.05, Math.max(0, dt)));
      // before drawing, because a change of size wipes the page
      governor.frame(dt);
      game.draw();
      requestAnimationFrame(loop);
      // the curtain opens on the title, and not on the last thing that was tried out behind it
      if (wait.isConnected && ++drawn === 3) open();
    };
    let drawn = 0;
    requestAnimationFrame(loop);
  }
}

/** Ways in for tools/playtest: `?dev&zone=train&day=3&auto` and so on. */
function hooks(game: Game, q: URLSearchParams) {
  Object.assign(window, { __game: game });
  if (q.has('seed')) game.seed = +q.get('seed')!;
  if (q.has('auto')) game.auto = true;
  if (q.has('slip')) game.bot.slip = +q.get('slip')!;
  if (q.has('think')) game.bot.think = +q.get('think')!;
  if (q.has('zone')) game.warp(q.get('zone') as ZoneId, +(q.get('day') ?? 1));
  const which = q.get('evening');
  if (which !== null) game.night(Number.isNaN(+which) ? which : +which);
  if (q.has('go')) game.begin();
  if (q.has('left')) game.left = +q.get('left')!;
}

start().catch((e: unknown) => {
  console.error(e);
  wait.classList.add('stuck');
  wait.querySelector('span')!.textContent = /webgl/i.test(String(e))
    ? 'Runner draws with WebGL 2, which is missing or switched off in this browser. Try another browser, or turn on hardware acceleration.'
    : 'Part of the game did not arrive. Check your connection, then reload the page.';
});
