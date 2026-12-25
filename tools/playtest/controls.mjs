// Plays with real key presses, swipes and buttons, in real time and without the autopilot, and checks each does its job.
//   node tools/playtest/controls.mjs [baseUrl]
import { launch, open } from './browser.mjs';

const base = process.argv[2] ?? 'http://localhost:5180/';
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Set up a page with `check` and `until` helpers bound to it. */
async function session(name, opts, play) {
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
  const lesson = async (make) => {
    await until('the hint lights up when it is time', `document.querySelector('.hint').classList.contains('now') && !document.querySelector('.hint').hidden`, 5000);
    await until('the world waits for her first move', `g.juice.scale < 0.1`, 2000);
    await wait(700);
    check('and goes on waiting', (await get('g.juice.scale')) < 0.1, await get('g.juice.scale'));
    await make(await get(`document.querySelector('.hint .act').textContent`));
    await until('until she makes it', `g.juice.scale > 0.9`, 1200);
    await until('which gets her past', `g.learned.side === 1 && g.hits === 0`, 2500);
  };
  // stand in an empty street, so nothing but the test moves her
  const empty = () => get(`(g.level.obstacles.length = g.level.pickups.length = g.level.path.length = 0, g.left = 30, true)`);
  try {
    await open(page, `${base}?dev&seed=5`);
    await play({ page, check, get, until, seen, empty, lesson });
  } catch (e) {
    check('finished without crashing', false, e.message.split('\n')[0]);
  } finally {
    const bad = [...new Set(errors)].filter((e) => !/404/.test(e));
    check('no console errors', !bad.length, bad.slice(0, 2).join(' | ').slice(0, 200));
    await browser.close();
  }
}

const keyboard = session('keyboard', { width: 1280, height: 720 }, async ({ page, check, get, until, seen, empty, lesson }) => {
  await until('title is showing', `g.state === 'title' && !document.querySelector('.title').hidden`);
  check('and says how to start', await seen('.title .press .keys'));
  // long enough for every sound to be ready before the first key, as it would be for a person
  await wait(1800);
  await page.keyboard.press('Space');
  await until('sound starts with the first key', `g.audio.ctx?.state === 'running'`, 2000);
  await get(`(() => { const a = (window.__ear = g.audio.ctx.createAnalyser()); a.fftSize = 2048; g.audio.master.connect(a); window.__loud = 0; setInterval(() => { const b = new Float32Array(2048); a.getFloatTimeDomainData(b); window.__loud = Math.sqrt(b.reduce((s, x) => s + x * x, 0) / 2048); }, 25); return true; })()`);
  check('there is an echo', await get('!!g.audio.echo.buffer'));
  await until('space starts the morning', `g.state === 'cut'`);
  await wait(250);
  for (let i = 0; i < 12 && (await get('g.state')) === 'cut'; i++) { await page.keyboard.press('Space'); await wait(120); }
  await until('a key skips the cut-scenes', `g.state === 'run'`, 3000);
  await until('a hint shows before the first obstacle', `!document.querySelector('.hint').hidden`, 5000);
  check('the hint names a move', /Jump|Slide|Left|Right/.test(await get(`document.querySelector('.hint .act').textContent`)), await get(`document.querySelector('.hint .act').textContent`));
  await until('music can be heard in the street', `window.__loud > 0.02`, 2500);
  await lesson((move) => page.keyboard.press({ Left: 'ArrowLeft', Right: 'ArrowRight' }[move]));
  await empty();
  // back to the middle first, whichever way she had to go
  await page.keyboard.press((await get('g.player.lane')) ? 'ArrowLeft' : 'ArrowRight');
  await until('back in the middle', `g.player.lane === 1`, 500);
  for (const [key, lane] of [['ArrowLeft', 0], ['ArrowRight', 1], ['d', 2], ['a', 1]]) {
    await page.keyboard.press(key);
    await until(`${key} changes lane`, `g.player.lane === ${lane} && Math.abs(g.player.x - ${lane - 1} * g.player.spacing) < 0.05`, 700);
  }
  for (const key of ['ArrowUp', 'w', 'Space']) {
    await until('on the ground', `g.player.grounded`, 1500);
    await page.keyboard.press(key);
    await until(`${key} jumps`, `!g.player.grounded`, 300);
  }
  await until('lands again', `g.player.grounded`, 1500);
  for (const key of ['ArrowDown', 's']) {
    await until('standing', `g.player.sliding <= 0`, 1500);
    await page.keyboard.press(key);
    await until(`${key} slides`, `g.player.sliding > 0`, 300);
  }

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

const phone = session('phone', { width: 402, height: 654, mobile: true }, async ({ page, check, get, until, seen, empty, lesson }) => {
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
  await lesson((move) => swipe({ Left: -70, Right: 70 }[move], 6));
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
  await until('lands', `g.player.grounded`, 1500);
  await swipe(5, -80);
  await until('swipe up jumps', `!g.player.grounded`, 300);
  await until('lands again', `g.player.grounded`, 1500);
  await swipe(-4, 80);
  await until('swipe down slides', `g.player.sliding > 0`, 300);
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

await Promise.all([keyboard, phone]);
const bad = results.filter((r) => r.result !== 'ok');
if (bad.length) console.table(bad);
console.log(`${results.length - bad.length} of ${results.length} checks passed (${results.filter((r) => r.device === 'keyboard').length} keyboard and gamepad, ${results.filter((r) => r.device === 'phone').length} touch)`);
process.exitCode = bad.length ? 1 : 0;
