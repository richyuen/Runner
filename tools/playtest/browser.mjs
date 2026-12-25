// Shared launcher for the play-test scripts: an isolated, GPU-backed headless browser.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean);

export async function launch({ width = 1280, height = 720, mobile = false } = {}) {
  const executablePath = CANDIDATES.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('No Chrome or Edge found; set CHROME_PATH.');
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--hide-scrollbars'],
    defaultViewport: { width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warn') errors.push(`[${m.type()}] ${m.text().slice(0, 1200)}`);
  });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + (e.stack || e.message).slice(0, 1200)));
  return { browser, page, errors };
}

/** Opens a URL and waits until the page reports itself ready. */
export async function open(page, url, timeout = 30000) {
  // a module that does not build never gets ready: say so at once instead of sitting out the time
  let broken;
  const failed = new Promise((_, no) => (broken = (r) => r.status() >= 500 && no(new Error(`${r.status()} for ${r.url()}`))));
  page.on('response', broken);
  try {
    const ready = page.goto(url, { waitUntil: 'domcontentloaded' }).then(() => page.waitForFunction(() => document.title === 'ready' || window.__ready === true, { timeout, polling: 60 }));
    ready.catch(() => {});
    await Promise.race([ready, failed]);
  } finally {
    page.off('response', broken);
  }
}
