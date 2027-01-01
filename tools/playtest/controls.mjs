// Plays with real key presses, swipes and buttons, in real time and without the autopilot, and checks each does its job.
//   node tools/playtest/controls.mjs [baseUrl] [which: keyboard, phone or after]
import { launch, open } from './browser.mjs';

const [base = 'http://localhost:5180/', only = ''] = process.argv.slice(2);
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Set up a page with `check` and `until` helpers bound to it. */
async function session(name, opts, play) {
  if (!name.startsWith(only)) return;
  const { browser, page, errors } = await launch(opts);
  const check = (what, ok, detail = '') => results.push({ device: name, check: what, result: ok ? 'ok' : 'FAILED', detail: String(detail) });
  const get = (fn) => page.evaluate(`(() => { const g = window.__game; return ${fn}; })()`);
  /** Waits for something to become true, and records whether it did. */
  const until = async (what, fn, ms = 4000) => {
    const t = Date.now();
    let ok = false;
    while (!(ok = await get(fn)) && Date.now() - t < ms) await wait(25);
    check(what, ok, ok ? '' : `still false after ${ms} ms`);
    return ok;
  };
  const seen = (sel) => get(`(() => { const e = document.querySelector('${sel}'); if (!e) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0; })()`);
  /** On the first day the world waits for a move she has not made before. `make` makes the one the hint asks for. */
  const lesson = async (kind, make) => {
    const first = `her first ${kind === 'side' ? 'sidestep' : kind}`;
    await until(`the hint lights up when it is time for ${first}`, `document.querySelector('.hint').classList.contains('now') && !document.querySelector('.hint').hidden`, 5000);
    await until(`the world waits for ${first}`, `g.juice.scale < 0.1`, 2000);
    await wait(700);
    check('and goes on waiting', (await get('g.juice.scale')) < 0.1, await get('g.juice.scale'));
    const move = await get(`document.querySelector('.hint .act').textContent`);
    check(`the hint names ${first}`, (kind === 'side' ? /^(Left|Right)$/ : /^Jump$/).test(move), move);
    await make(move);
    await until('until she makes it', `g.juice.scale > 0.9`, 1200);
    await until('which gets her past', `g.learned.${kind} === 1 && g.hits === 0`, 2500);
  };
  // stand in an empty street, so nothing but the test moves her
  const empty = () => get(`(g.level.obstacles.length = g.level.pickups.length = g.level.path.length = 0, g.left = 30, true)`);
  /** Tries one way of making a move after another. */
  const each = async (does, ways, how) => {
    const [ready, done] = does === 'jumps' ? [`g.player.grounded`, `!g.player.grounded`] : [`g.player.grounded && g.player.sliding <= 0`, `g.player.sliding > 0`];
    for (const way of ways) {
      await until('ready for the next move', ready, 1500);
      await how(way);
      await until(`${way} ${does}`, done, 300);
    }
    await until('and back to running', `g.player.grounded && g.player.sliding <= 0`, 1500);
  };
  /** Where she is seen from the side there is only forwards. */
  const nothing = async (ways, how) => {
    for (const way of ways) {
      await how(way);
      await wait(120);
      check(`${way} does nothing from the side`, await get(`g.player.x === 0 && g.player.lane === 1 && g.player.grounded && g.player.sliding <= 0`));
    }
  };
  try {
    await open(page, `${base}?dev&seed=5`);
    await play({ page, check, get, until, seen, empty, lesson, each, nothing });
  } catch (e) {
    check('finished without crashing', false, e.message.split('\n')[0]);
  } finally {
    const bad = [...new Set(errors)].filter((e) => !/404/.test(e));
    check('no console errors', !bad.length, bad.slice(0, 2).join(' | ').slice(0, 200));
    await browser.close();
  }
}

const keyboard = session('keyboard', { width: 1280, height: 720 }, async ({ page, check, get, until, seen, empty, lesson, each, nothing }) => {
  const key = (k) => page.keyboard.press(k);
  await until('title is showing', `g.state === 'title' && !document.querySelector('.title').hidden`);
  check('and says how to start', await seen('.title .press .keys'));
  // long enough for every sound to be ready before the first key, as it would be for a person
  await wait(1800);
  await page.keyboard.press('Space');
  await until('sound starts with the first key', `g.audio.ctx?.state === 'running'`, 2000);
  await get(`(() => { const a = (window.__ear = g.audio.ctx.createAnalyser()); a.fftSize = 2048; g.audio.master.connect(a); window.__loud = 0; setInterval(() => { const b = new Float32Array(2048); a.getFloatTimeDomainData(b); window.__loud = Math.sqrt(b.reduce((s, x) => s + x * x, 0) / 2048); }, 25); return true; })()`);
  // it is worked out on the side, which takes as long as the computer is busy with other things
  await until('there is an echo', '!!g.audio.echo.buffer', 10000);
  await until('space starts the morning', `g.state === 'cut'`);
  await wait(250);
  for (let i = 0; i < 12 && (await get('g.state')) === 'cut'; i++) { await page.keyboard.press('Space'); await wait(120); }
  await until('a key skips the cut-scenes', `g.state === 'run'`, 3000);
  await until('a hint shows before the first obstacle', `!document.querySelector('.hint').hidden`, 5000);
  await until('music can be heard in the street', `window.__loud > 0.02`, 2500);
  // the street is seen from the side
  await lesson('jump', () => key('ArrowUp'));
  await empty();
  await each('jumps', ['ArrowUp', 'w', 'Space', 'Enter'], key);
  await each('slides', ['ArrowDown', 's'], key);
  await nothing(['ArrowLeft', 'ArrowRight', 'a', 'd'], key);

  // and the cycle lane from behind
  await get(`(g.warp('bike', 1), true)`);
  await lesson('side', (move) => key({ Left: 'ArrowLeft', Right: 'ArrowRight' }[move]));
  await empty();
  // back to the middle first, whichever way she had to go
  await page.keyboard.press((await get('g.player.lane')) ? 'ArrowLeft' : 'ArrowRight');
  await until('back in the middle', `g.player.lane === 1`, 500);
  for (const [k, lane] of [['ArrowLeft', 0], ['ArrowRight', 1], ['d', 2], ['a', 1]]) {
    await key(k);
    await until(`${k} changes lane`, `g.player.lane === ${lane} && Math.abs(g.player.x - ${lane - 1} * g.player.spacing) < 0.05`, 700);
  }
  await each('jumps', ['ArrowUp', 'Space'], key);
  await each('slides', ['ArrowDown'], key);

  await page.keyboard.press('p');
  await until('P pauses', `g.paused && !document.querySelector('.pause').hidden`);
  const held = await get('g.left');
  await wait(1500);
  check('the clock stops while paused', (await get('g.left')) === held);
  check('the music stops while paused', (await get('window.__loud')) < 0.004, await get('window.__loud'));
  await page.keyboard.press('Escape');
  await until('Escape resumes', `!g.paused && document.querySelector('.pause').hidden`);
  await wait(300);
  check('the clock runs again', (await get('g.left')) < held);

  const label = (a) => get(`document.querySelector('[data-act=${a}]').textContent`);
  await page.keyboard.press('m');
  check('M turns the sound off', (await label('mute')) === 'Sound off');
  await wait(1300);
  check('sound off is silent', (await get('window.__loud')) < 0.004, await get('window.__loud'));
  await page.keyboard.press('c');
  check('C turns calm on', (await label('calm')) === 'Calm on' && (await get('g.juice.calm')));

  await empty();
  await page.setViewport({ width: 700, height: 1000 });
  await until('the picture follows the window', `g.pipe.renderer.domElement.width / g.pipe.renderer.domElement.height < 0.75 && Math.abs(g.rig.aspect - 0.7) < 0.02`, 2000);
  await page.setViewport({ width: 1280, height: 720 });
  await wait(100);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await until('leaving the tab pauses', `g.paused`);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.keyboard.press('Enter');
  await until('Enter resumes', `!g.paused`);

  await page.evaluate(() => {
    const pad = { index: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] };
    window.__pad = pad;
    navigator.getGamepads = () => [pad];
  });
  await until('on the ground', `g.player.grounded`, 1500);
  await get('(window.__pad.buttons[0].pressed = true)');
  await until('a gamepad button jumps', `!g.player.grounded`, 400);
  await get('(window.__pad.buttons[0].pressed = false)');
  const lane = await get('g.player.lane');
  await get(`(window.__pad.axes[0] = ${lane ? -1 : 1})`);
  await until('a gamepad stick changes lane', `g.player.lane !== ${lane}`, 400);
  await get('(window.__pad.axes[0] = 0)');

  await get('(g.left = 0.4)');
  await until('running out of time ends the run', `g.state === 'late'`, 3000);
  await until('the attendance card appears', `!document.querySelector('.result').hidden`, 6000);
  await wait(900);
  await page.keyboard.press('Space');
  await until('space runs again', `g.state !== 'late' && g.left > 29 && document.querySelector('.result').hidden`, 3000);
  check('the best score is kept', (await get('JSON.parse(localStorage.getItem("runner.best")).score')) > 0, await get('localStorage.getItem("runner.best")'));

  await open(page, `${base}?dev&seed=5`);
  check('sound and calm are remembered', (await label('mute')) === 'Sound off' && (await label('calm')) === 'Calm on');
});

const phone = session('phone', { width: 402, height: 654, mobile: true }, async ({ page, check, get, until, seen, empty, lesson, each, nothing }) => {
  const cdp = await page.createCDPSession();
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const swipe = async (dx, dy, x = 200, y = 440) => {
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: x + (dx * i) / 4, y: y + (dy * i) / 4 }]);
    await touch('touchEnd', []);
  };
  const tap = async (x, y) => { await touch('touchStart', [{ x, y }]); await touch('touchEnd', []); };
  const press = async (sel) => {
    const r = await get(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; })()`);
    await tap(r[0], r[1]);
    return r;
  };
  await until('title is showing', `g.state === 'title' && !document.querySelector('.title').hidden`);
  check('title says tap', (await seen('.title .press .taps')) && !(await seen('.title .press .keys')));
  await tap(195, 400);
  await until('a tap starts the morning', `g.state === 'cut'`);
  await wait(250);
  for (let i = 0; i < 12 && (await get('g.state')) === 'cut'; i++) { await tap(195, 400); await wait(120); }
  await until('taps skip the cut-scenes', `g.state === 'run'`, 3000);
  // the street is seen from the side
  await lesson('jump', () => tap(195, 400));
  await empty();
  const ways = { 'a tap': () => tap(195, 400), 'a swipe up': () => swipe(5, -80), 'a tap at the very edge': () => tap(4, 300), 'a swipe down': () => swipe(-4, 80), 'a swipe left': () => swipe(-70, 6), 'a swipe right': () => swipe(70, -8) };
  await each('jumps', ['a tap', 'a swipe up', 'a tap at the very edge'], (w) => ways[w]());
  await each('slides', ['a swipe down'], (w) => ways[w]());
  await nothing(['a swipe left', 'a swipe right'], (w) => ways[w]());

  // and the cycle lane from behind
  await get(`(g.warp('bike', 1), true)`);
  await lesson('side', (move) => swipe({ Left: -70, Right: 70 }[move], 6));
  await empty();
  // back to the middle first, whichever way she had to go
  await swipe((await get('g.player.lane')) ? -70 : 70, 0);
  await until('back in the middle', `g.player.lane === 1`, 500);
  await wait(200);
  await swipe(-70, 6);
  await until('swipe left', `g.player.lane === 0`, 500);
  await swipe(70, -8);
  await until('swipe right', `g.player.lane === 1`, 500);
  await swipe(-70, 0);
  await wait(200);
  await swipe(180, 20);
  await wait(200);
  check('a long swipe is still one lane', (await get('g.player.lane')) === 1, await get('g.player.lane'));
  // from the side of the screen a phone's browser would make a swipe mean "back"
  await get(`(window.__kept = [], addEventListener('touchstart', (e) => window.__kept.push(e.defaultPrevented)), true)`);
  await swipe(70, 4, 5);
  await until('swipe right from the very edge', `g.player.lane === 2`, 500);
  await swipe(-70, 4, 397);
  await until('swipe left from the very edge', `g.player.lane === 1`, 500);
  await swipe(0, 0);
  check('the browser gets no swipe from the edge', (await get('String(window.__kept)')) === 'true,true,false', await get('String(window.__kept)'));
  await touch('touchStart', [{ x: 120, y: 480 }]);
  for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: 120 + i * 20, y: 480 }]);
  for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: 200, y: 480 - i * 20 }]);
  await touch('touchEnd', []);
  await until('turning a corner is two moves', `g.player.lane === 2 && !g.player.grounded`, 400);
  await each('jumps', ['a swipe up', 'a tap'], (w) => ways[w]());
  await each('slides', ['a swipe down'], (w) => ways[w]());
  await empty();
  check('pause button is on screen', await seen('.hold'));
  const r = await press('.hold');
  check('pause button is big enough for a thumb', r[2] >= 40 && r[3] >= 40, `${r[2].toFixed(0)}x${r[3].toFixed(0)}`);
  await until('pause button pauses', `g.paused`);
  await press('.pause [data-act=pause]');
  await until('"Keep running" resumes', `!g.paused`);
  await wait(200);
  await press('.hold');
  await until('pauses again', `g.paused`);
  await press('.pause [data-act=restart]');
  await until('"Start over" starts a new run', `!g.paused && g.state === 'cut' && g.dist === 0`);
});

/** From the time clock to the next alarm. `hand` gives a way to skip, by key or by tap, and one to go on after a pause. */
const after = (name, opts, hand) => session(name, opts, async (it) => {
  const { page, check, get, until, seen } = it;
  const [go, on_] = await hand(it);
  await until('what the evening needs has arrived', `g.assets.has('bed') && g.assets.has('boss') && g.assets.has('face_smile')`, 15000);
  // keep a list of the scenes as they come
  await get(`(() => { const s = g.cuts.evening.scenes; window.__on = []; for (const [k, f] of Object.entries(s)) s[k] = () => (window.__on.push(k), f()); return true; })()`);
  const on = () => get('window.__on.join(" ")');
  await get(`(g.evenings = 0, localStorage.removeItem('runner.evenings'), g.warp('office', 1), true)`);
  await until('in the office', `g.state === 'run'`);
  await get(`(g.level.obstacles.length = g.level.pickups.length = g.level.path.length = 0, g.player.s = g.level.length - 3, true)`);
  await until('she clocks in', `g.state === 'cut'`, 3000);
  await until('and her first evening starts at her desk', `window.__on[0] === 'desk'`, 5000);
  check('with the time of day, but not the seconds', (await seen('.face > :nth-child(4)')) && !(await seen('.face > :nth-child(7)')) && !(await seen('.points')));
  await wait(700);
  check('it says that it can be skipped', await seen('.pass'));
  await go();
  await until('once is on to the next picture', `window.__on.join(' ') === 'desk bar'`, 400);
  await wait(1000);
  await go();
  await until('and once more the one after', `window.__on.join(' ') === 'desk bar summit'`, 400);
  await wait(1000);
  check('and no further', (await on()) === 'desk bar summit' && (await get('g.day')) === 1, await on());
  await get('(g.setPaused(true), true)');
  const time = () => get(`document.querySelector('.face').textContent`);
  const held = [await on(), await time()].join();
  check('no skipping while paused', !(await seen('.pass')));
  await wait(1500);
  check('pausing holds it', [await on(), await time()].join() === held, held);
  await on_();
  await until('going on', `!g.paused`, 400);
  check('from where it was', (await on()) === 'desk bar summit', await on());
  await until('by itself', `window.__on.length > 3`, 4000);
  await go();
  await wait(200);
  await go();
  await until('twice is the next morning', `g.day === 2 && g.state === 'cut' && !document.querySelector('#ui').classList.contains('evening')`, 600);
  check('with nothing left of the evening', !(await seen('.pass')) && (await seen('.points')) && (await seen('.face > :nth-child(7)')));
  check('and a fair amount of time', (await get('g.left')) >= 28.5, await get('g.left'));
  check('the first evening is remembered', await get(`localStorage.getItem('runner.evenings') === '{"seen":1}'`), await get(`localStorage.getItem('runner.evenings')`));

  await get(`(window.__on.length = 0, g.night(0), true)`);
  await until('an evening', `window.__on.length === 1`, 1000);
  await get(`(g.act('pause'), true)`);
  await until('can be paused', `g.paused`);
  await get(`(g.act('restart'), true)`);
  await until('and given up for a new run', `!g.paused && g.day === 1 && g.state === 'cut' && g.dist === 0`);
  for (let i = 0; i < 12 && (await get('g.state')) === 'cut'; i++) { await go(); await wait(120); }
  await until('that gets as far as the street', `g.state === 'run'`, 3000);
  check('in her hat and scarf, and with a straight face', await get(`g.hero.loop.visible && g.hero.scarf.mesh.visible && g.hero.pack.visible && g.hero.cap.scale.x > 0.5 && g.hero.faces.plain.visible && g.hero.root.scale.x === 1`));
  check('and with the usual clock', !(await seen('.pass')) && (await seen('.points')) && (await seen('.face > :nth-child(7)')));

  // one after another, every evening there is
  for (let n = 1; n <= 6; n++) {
    await get(`(window.__on.length = 0, g.evenings = ${n}, g.night(${n}), true)`);
    for (let i = 0; i < 9 && (await get('g.day')) !== 2; i++) { await wait(60); await get('(g.skip = true, g.cuts.evening.tapped = -9, g.day)'); }
    const seen = await on();
    check(`evening ${n + 1} is short, and ends with the light going out`, seen.split(' ').length <= 5 && seen.endsWith('sleep'), seen);
    await get('(g.day = 1, true)');
  }
  // on a slow line none of it may be there yet
  await get(`(window.__on.length = 0, g.day = 1, g.evenings = 0, g.assets.has = () => false, g.script = (function* () { yield* g.evening(); yield* g.commute(0, 2); })(), true)`);
  await until('without the models it is simply the next day', `g.day === 2 && !window.__on.length && g.state === 'cut'`, 500);
  check('and the first evening is still to come', (await get('g.evenings')) === 0, await get('g.evenings'));
  await get('(delete g.assets.has, 1)');
});
const evening = after('after work', { width: 1280, height: 720 }, ({ page }) => {
  const space = () => page.keyboard.press('Space');
  return [space, space];
});
const evenings = after('after work, phone', { width: 402, height: 654, mobile: true }, async ({ page, get }) => {
  const cdp = await page.createCDPSession();
  const tap = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  return [() => tap(195, 400), async () => tap(...(await get(`(() => { const r = document.querySelector('.pause [data-act=pause]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`)))];
});

await Promise.all([keyboard, phone, evening, evenings]);
const bad = results.filter((r) => r.result !== 'ok');
if (bad.length) console.table(bad);
console.log(`${results.length - bad.length} of ${results.length} checks passed (${results.filter((r) => r.device === 'keyboard').length} keyboard and gamepad, ${results.filter((r) => r.device === 'phone').length} touch, ${results.filter((r) => r.device.startsWith('after')).length} after work)`);
process.exitCode = bad.length ? 1 : 0;
