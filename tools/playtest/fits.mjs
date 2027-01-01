// Whether every screen fits the page, at the sizes browsers really leave: nothing cut off, and nothing on top of anything else.
// And whether her face can be seen when each zone opens, with nothing on top of it.
//   node tools/playtest/fits.mjs [baseUrl]
import { launch, open } from './browser.mjs';

const base = process.argv[2] ?? 'http://localhost:5180/';
/** Width and height, then the edges that a notch or the home bar takes: left, top, right, bottom. A phone's browser keeps a good part of the screen for itself. */
const PHONES = {
  'iPhone, Safari': [402, 654],
  'iPhone, sideways': [874, 340, 62, 0, 62, 21],
  'iPhone, whole screen': [402, 874, 0, 62, 0, 34],
  'large iPhone': [440, 736],
  'small iPhone': [375, 553],
  'small iPhone, sideways': [667, 310],
  'Android, Chrome': [412, 785],
  'small Android': [360, 600],
  'small Android, sideways': [640, 300],
  'folding phone, shut': [344, 764],
  'folding phone, open': [690, 760],
  'smallest phone': [320, 454],
  tablet: [820, 1106],
  'tablet, sideways': [1180, 746],
};
const COMPUTERS = {
  desktop: [1920, 969],
  laptop: [1280, 600],
  wide: [2560, 1080],
  'very wide': [3440, 1300],
  'narrow window': [700, 900],
  'square window': [900, 900],
  'nearly square window': [1000, 900],
  'low window': [1000, 420],
};

/** Runs in the page: puts each screen up in turn with the longest things it may have to say, and measures. Returns what is wrong. */
async function measure([left = 0, top = 0, right = 0, bottom = 0]) {
  const g = window.__game;
  const { hud } = g;
  const best = Object.assign(g.best, { score: 1234567, day: 23 });
  const week = Array.from({ length: 6 }, (_, i) => ({ day: 18 + i, spare: 24.31 - i * 3 }));
  const late = { days: [...week.slice(1), { day: 23, spare: null }], day: 23, dist: 23456, score: best.score, best: best.score, better: true, where: 'Day 23 ended 128 m from the time clock.' };
  const running = () => {
    hud.clear();
    hud.clock(28.4, false);
    hud.score(best.score, 16, 23, 0.6);
  };
  const top3 = ['.clock', '.where', '.points'];
  const screens = {
    title: [() => hud.title(true, best), ['.premise', '.press', '.legend', '.best', '.switches button']],
    run: [() => (running(), hud.hint('left')), [...top3, '.hint', '.hold svg']],
    low: [() => (running(), hud.clock(8.4, false), hud.pop('−2.5', 'bad')), [...top3, '.count', '.pop']],
    praise: [() => (running(), hud.pop('Late jump'), hud.pop('Close'), hud.pop('+1.0', 'time')), [...top3, '.pop']],
    evening: [() => (running(), hud.evening(true), hud.hour(22.8), hud.progress(4, 0.5), hud.pass(true)), ['.clock', '.where', '.pass', '.hold svg']],
    paused: [() => (running(), hud.paused(true)), [...top3, '.pause h2', '.pause button', '.switches button']],
    'on time': [() => (running(), hud.clock(1.9, false), hud.onTime(week, 24.9, 298765, best.score)), [...top3, '.count', '.verdict .glyph', '.verdict .word', '.verdict .note', '.card']],
    late: [() => (running(), hud.clock(0, false), hud.late(late)), ['.clock', '.verdict .glyph', '.verdict .word', '.verdict .note', '.card', '.result .press']],
  };
  const wrong = [];
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  for (const [name, [go, parts]] of Object.entries(screens)) {
    hud.paused(false);
    go();
    await frame();
    for (const a of document.getAnimations()) {
      // where things come to rest; what flies past is caught at its largest
      a.pause();
      a.currentTime = a.effect.target?.classList.contains('pop') ? 130 : Math.min(2000, a.effect.getComputedTiming().endTime);
    }
    const boxes = [];
    for (const sel of parts) {
      for (const e of hud.el.querySelectorAll(sel)) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(e).visibility !== 'visible') continue;
        // words are only as wide as they are, whatever their box
        const words = document.createRange();
        words.selectNodeContents(e);
        const w = e.matches('p, h2, .note, .word') ? words.getBoundingClientRect() : r;
        boxes.push([sel, w.left, r.top, w.right, r.bottom]);
      }
    }
    if (name === 'title') {
      // the letters are part of the picture: look for orange in it, wherever the camera has swung to
      const view = document.getElementById('view');
      const c = new OffscreenCanvas(innerWidth, innerHeight).getContext('2d', { willReadFrequently: true });
      const [w, h] = [innerWidth, innerHeight];
      for (const s of [7.5, 15]) {
        for (let i = 0; i < s * 20; i++) g.update(0.05);
        g.draw();
        c.drawImage(view, 0, 0, w, h);
        const px = c.getImageData(0, 0, w, h).data;
        const box = [w, h, 0, 0];
        for (let y = 0; y < h; y++) {
          for (let x = 0, run = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            run = px[i] > 200 && px[i + 1] > 60 && px[i + 1] < 140 && px[i + 2] < 90 ? run + 1 : 0;
            if (run > w * 0.02) box.splice(0, 4, Math.min(box[0], x - run), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y));
          }
        }
        // what is off the page cannot be seen, so letters that go right up to an edge have been cut off by it
        const gap = Math.min(box[0], box[1], w - 1 - box[2], h - 1 - box[3]);
        if (gap < 4) wrong.push('title: the letters are cut off by the edge of the page');
        if (box[2] - box[0] < w * 0.4) wrong.push(`title: the letters are only ${Math.round(((box[2] - box[0]) / w) * 100)}% of the page wide`);
        boxes.push(['the letters', ...box]);
      }
    }
    // hand-drawn edges and tilted paper may stray a little
    const give = 5;
    for (const [i, [a, x0, y0, x1, y1]] of boxes.entries()) {
      const out = Math.max(left - x0, top - y0, x1 - innerWidth + right, y1 - innerHeight + bottom);
      if (out > give) wrong.push(`${name}: ${a}, ${Math.round(out)} px off the page`);
      for (const [b, u0, v0, u1, v1] of boxes.slice(i + 1)) {
        const over = Math.min(x1, u1) - Math.max(x0, u0);
        const deep = Math.min(y1, v1) - Math.max(y0, v0);
        if (a !== b && over > give && deep > give) wrong.push(`${name}: ${a} and ${b}, overlapping by ${Math.round(over)} x ${Math.round(deep)} px`);
      }
    }
  }
  hud.paused(false);
  hud.clear();
  return [...new Set(wrong)];
}

/** Runs in the page: goes through the opening shots of every zone, and watches where her face and the big word are. */
function openings([left = 0, top = 0, right = 0, bottom = 0]) {
  const g = window.__game;
  const wrong = [];
  for (const zone of ['street', 'bike', 'bus', 'station', 'train', 'office']) {
    g.warp(zone, 1);
    const slam = g.hud.el.querySelector('.slam');
    let come;
    for (let i = 1; i <= 40; i++) {
      g.update(1 / 60);
      // the word comes with the first step
      if (!come) {
        [come] = slam.getAnimations();
        come.pause();
      }
      if (i % 4) continue;
      come.currentTime = (i / 60) * 1000;
      g.rig.cam.updateMatrixWorld();
      g.hero.root.updateWorldMatrix(true, true);
      // brow to chin, as it is in the model
      const face = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of [[-0.062, 1.53], [0.062, 1.53], [-0.045, 1.41], [0.045, 1.41], [0, 1.385]]) {
        const v = g.hero.faces.plain.localToWorld(g.hero.root.position.clone().set(x, y, -0.08)).project(g.rig.cam);
        const [u, w] = [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
        face.splice(0, 4, Math.min(face[0], u), Math.min(face[1], w), Math.max(face[2], u), Math.max(face[3], w));
      }
      // seen from behind there is no face to cover
      const at = g.hero.faces.plain.localToWorld(g.hero.root.position.clone().set(0, 1.45, 0));
      const ahead = g.hero.faces.plain.localToWorld(g.hero.root.position.clone().set(0, 1.45, -1)).sub(at).normalize();
      if (g.rig.cam.position.clone().sub(at).normalize().dot(ahead) < -0.5) continue;
      const first = i <= 20;
      // the train begins with her face, and everywhere else it is all of her
      if (first && zone === 'train') {
        const wide = face[2] - face[0];
        if (wide < Math.min(innerWidth, innerHeight) * 0.1) wrong.push(`${zone}: her face is only ${Math.round(wide)} px wide`);
        const out = Math.max(left - face[0], top - face[1], face[2] - innerWidth + right, face[3] - innerHeight + bottom);
        if (out > 0) wrong.push(`${zone}: her face, ${Math.round(out)} px off the page`);
      }
      for (const sel of ['.slam .glyph', '.slam .word', ...(first ? ['.clock', '.where', '.points'] : [])]) {
        const e = g.hud.el.querySelector(sel);
        if (sel.startsWith('.slam') && getComputedStyle(slam).opacity < 0.2) continue;
        const r = e.getBoundingClientRect();
        const over = Math.min(r.right, face[2]) - Math.max(r.left, face[0]);
        const deep = Math.min(r.bottom, face[3]) - Math.max(r.top, face[1]);
        if (r.width && over > 2 && deep > 2) wrong.push(`${zone}: ${sel} is over her face`);
        // between landing and leaving; the edges of a character's square are empty
        const off = Math.max(left - r.left, top - r.top, r.right - innerWidth + right, r.bottom - innerHeight + bottom);
        if (sel.startsWith('.slam') && i >= 8 && i <= 31 && off > innerWidth * 0.01) wrong.push(`${zone}: ${sel}, ${Math.round(off)} px off the page`);
      }
    }
  }
  return [...new Set(wrong)];
}

const table = [];
let done = 0;
/** Several browsers share the pages out, which takes a fraction of the time. A phone's stays a phone's. */
const share = (sizes, mobile, n) => Array.from({ length: n }, (_, k) => ({ mobile, sizes: Object.entries(sizes).filter((_, i) => i % n === k) }));
await Promise.all(
  [...share(PHONES, true, 4), ...share(COMPUTERS, false, 3)].map(async ({ mobile, sizes }) => {
    const [[, [width, height]]] = sizes;
    const { browser, page, errors } = await launch({ width, height, mobile });
    try {
      const cdp = await page.createCDPSession();
      await open(page, `${base}?dev&manual&seed=5`);
      // the title first, for all of them, because there is no way back to it from the bus
      for (const look of [measure, openings]) {
        for (const [name, [w, h, left = 0, top = 0, right = 0, bottom = 0]] of sizes) {
          await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
          await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left, top, right, bottom } });
          // the game takes a frame longer than the page to change its shape
          await page.waitForFunction((x, y) => innerWidth === x && innerHeight === y && Math.abs(window.__game.rig.aspect - x / y) < 0.01, {}, w, h);
          const wrong = await page.evaluate(look, [left, top, right, bottom]);
          for (const what of wrong) table.push({ page: `${name} ${w}x${h}`, wrong: what });
          done++;
        }
      }
    } catch (e) {
      table.push({ page: mobile ? 'phones' : 'computers', wrong: e.message.split('\n')[0] });
    } finally {
      for (const e of new Set(errors)) if (!/404|X3595/.test(e)) table.push({ page: mobile ? 'phones' : 'computers', wrong: e.slice(0, 160) });
      await browser.close();
    }
  }),
);
if (table.length) console.table(table);
console.log(`${done / 2} page sizes, 8 screens and 6 openings each: ${table.length ? `${table.length} things do not fit` : 'everything fits'}`);
process.exit(table.length ? 1 : 0);
