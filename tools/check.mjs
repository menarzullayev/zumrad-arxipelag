// Browser checks for the built site (run `npm run build` first, then `cd tools && npm ci && node check.mjs`).
//   node check.mjs              all checks
//   node check.mjs --self-test  negative tests: each helper must reject a known-bad case
// Set CHROMIUM_PATH to a Chrome/Chromium binary; otherwise the newest one in the Playwright cache is used.
import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', process.env.SITE_DIR || 'dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.txt': 'text/plain', '.md': 'text/markdown' };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const rel = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '');
        const file = join(ROOT, rel || 'index.html');
        if (!file.startsWith(ROOT + sep) && file !== ROOT) throw new Error('outside root');
        const body = await readFile(file); // read first, so a missing file still gets a clean 404
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
        res.end(body);
      } catch { res.writeHead(404); res.end(); }
    });
    server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
  });
}
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const base = process.platform === 'win32' ? join(process.env.LOCALAPPDATA || '', 'ms-playwright') : join(os.homedir(), '.cache', 'ms-playwright');
  if (!existsSync(base)) return undefined;
  for (const b of readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort((a, c) => c.split('-')[1] - a.split('-')[1])) {
    for (const e of ['chrome-win64/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome']) { const f = join(base, b, e); if (existsSync(f)) return f; }
  }
  return undefined;
}

const SLACK = 2;
const inside = (r, b) => r.left >= b.left - SLACK && r.top >= b.top - SLACK && r.right <= b.right + SLACK && r.bottom <= b.bottom + SLACK;
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
// words and letters that must not appear on the English page
const hasUzbek = (txt) => /o‘|g‘|\b(arxipelag|kadr|boshqaruv|ovoz|yuklanmoqda|kirish|qayiq)\b/i.test(txt);
const EN_SHOTS = ['Low flight along the shore', 'The limestone peak', 'Over the archipelago', 'Dive under the surface', 'Behind the boat', 'Over the waves'];

const failures = [];
let passed = 0;
const expect = (ok, what) => { if (ok) passed++; else failures.push(what); };

if (process.argv.includes('--self-test')) {
  const box = { left: 0, top: 0, right: 100, bottom: 100 };
  expect(!inside({ left: 10, top: -20, right: 50, bottom: 50 }, box), 'inside() must reject a box cut at the top');
  expect(inside({ left: 10, top: 10, right: 90, bottom: 90 }, box), 'inside() must accept a box within');
  expect(overlap({ left: 0, top: 0, right: 50, bottom: 50 }, { left: 40, top: 40, right: 90, bottom: 90 }) > 0, 'overlap() must see intersecting boxes');
  expect(overlap({ left: 0, top: 0, right: 50, bottom: 50 }, { left: 60, top: 0, right: 90, bottom: 50 }) === 0, 'overlap() must be 0 for separate boxes');
  expect(hasUzbek('Arxipelagga kirish') && hasUzbek('Kadr 1 / 6') && hasUzbek('Ovoz: yoqilgan'), 'hasUzbek() must see Uzbek text');
  expect(!hasUzbek('Enter the archipelago') && !hasUzbek('Shot 1 / 6 · Sound: on'), 'hasUzbek() must accept English text');
} else {
  const { url, close } = await serve();
  const browser = await chromium.launch({ executablePath: findChromium(), args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const open = async (ctxOpts) => {
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(String(e)));
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready'), null, { timeout: 120000 });
    return page;
  };
  const rect = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el || el.closest('[hidden]')) return null; const r = el.getBoundingClientRect(); return r.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; }, sel);

  // desktop: language, start screen, Enter, HUD, adaptive quality
  {
    const p = await open({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
    const startText = await p.textContent('#loading');
    expect(/Emerald Archipelago/.test(startText) && !hasUzbek(startText), 'the start screen is in English by default');
    expect(await p.locator('#enter').isVisible(), 'the Enter button shows when the scene is ready');
    expect((await p.evaluate(() => window.__orol.state())).started === false, 'the cinematic waits for Enter');
    expect(await p.evaluate(() => getComputedStyle(document.querySelector('.hud')).visibility) === 'hidden', 'the HUD is hidden behind the start screen');
    expect(/^Ready$/.test((await p.textContent('#loadText')).trim()), 'the start screen says Ready once everything has loaded');
    // the live scene shows behind the start screen: the sky and sea in the right half are not black
    const lum = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return s / (d.length / 4); }, (await p.screenshot({ clip: { x: 700, y: 80, width: 520, height: 300 } })).toString('base64'));
    expect(lum > 45, `the live scene shows behind the start screen (mean brightness ${lum.toFixed(0)})`);
    await p.click('#lang');
    expect(/Arxipelagga kirish/.test(await p.textContent('#enter')) && (await p.evaluate(() => document.documentElement.lang)) === 'uz', 'the language button switches the start screen to Uzbek');
    await p.reload();
    await p.waitForFunction(() => document.getElementById('loading')?.classList.contains('ready'), null, { timeout: 120000 });
    expect(/Arxipelagga kirish/.test(await p.textContent('#enter')), 'the language choice is remembered after a reload');
    await p.click('#lang');
    expect(/Enter the archipelago/.test(await p.textContent('#enter')), 'the language button switches back to English');
    await p.click('#enter');
    await p.waitForFunction(() => document.getElementById('loading').classList.contains('done'));
    expect((await p.evaluate(() => window.__orol.state())).started === true, 'Enter starts the cinematic');
    const sound = await p.waitForFunction(() => window.__orol.state().soundState === 'on', null, { timeout: 8000 }).then(() => true, () => false);
    expect(sound && await p.getAttribute('#btnSound', 'aria-pressed') === 'true', 'Enter also turns the sound on');
    await p.waitForTimeout(1200);
    expect(EN_SHOTS.includes(await p.textContent('#shotName')) && /^Shot \d \/ 6$/.test(await p.textContent('#shotIdx')), 'the shot card is in English');
    const hud = await p.evaluate(() => document.querySelector('.hud').innerText);
    expect(!hasUzbek(hud), `the HUD is in English (${hasUzbek(hud) ? hud.replace(/\s+/g, ' ').slice(0, 80) : 'ok'})`);
    expect(await p.locator('#panel').isHidden(), 'the controls panel is closed by default');
    expect(await p.locator('#sea').isHidden() && await p.locator('#stats').isHidden(), 'sea state and statistics are inside the closed panel');
    await p.click('#btnPanel');
    expect(await p.locator('#sea').isVisible() && await p.locator('#stats').isVisible() && await p.getAttribute('#btnPanel', 'aria-expanded') === 'true', 'the Controls button opens the panel');
    await p.click('#btnFree');
    expect((await p.evaluate(() => window.__orol.state())).mode === 'free', 'Free camera switches to the free camera');
    await p.click('#btnFree');
    expect((await p.evaluate(() => window.__orol.state())).mode === 'cine', 'Free camera again returns to the cinematic');
    const d0 = await p.evaluate(() => window.__orol.dpr());
    await p.evaluate(() => { for (let i = 0; i < 4; i++) window.__orol.adaptQuality(10); });
    const d1 = await p.evaluate(() => window.__orol.dpr());
    expect(d1 < d0 || d0 <= 0.8, `slow frames lower the pixel ratio (${d0} -> ${d1})`);
    await p.evaluate(() => { for (let i = 0; i < 4; i++) window.__orol.adaptQuality(60); });
    expect(await p.evaluate(() => window.__orol.dpr()) === d1, 'fast frames leave the pixel ratio alone');
    expect(p.errors.length === 0, `desktop: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  // the browser language picks Uzbek by itself
  {
    const p = await open({ viewport: { width: 1280, height: 720 }, locale: 'uz-UZ' });
    expect(/Arxipelagga kirish/.test(await p.textContent('#enter')), 'an Uzbek browser language opens the page in Uzbek');
    await p.context().close();
  }
  // phones: nothing falls off the screen, before and after Enter
  for (const size of [{ name: 'phone 390x844', viewport: { width: 390, height: 844 } }, { name: 'phone 320x568', viewport: { width: 320, height: 568 } }]) {
    const p = await open({ ...size, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' });
    const screen = { left: 0, top: 0, right: size.viewport.width, bottom: size.viewport.height };
    for (const sel of ['#enter', '#lang', '.start-copy']) { const r = await rect(p, sel); expect(r && inside(r, screen), `${size.name}: ${sel} on screen at the start`); }
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${size.name}: no horizontal scroll`);
    await p.tap('#enter');
    await p.waitForFunction(() => document.getElementById('loading').classList.contains('done'));
    await p.waitForTimeout(800);
    for (const sel of ['.brand', '.shot', '.controls', '#lang']) { const r = await rect(p, sel); expect(r && inside(r, screen), `${size.name}: ${sel} on screen after Enter`); }
    const [brand, lang] = [await rect(p, '.brand'), await rect(p, '#lang')];
    expect(brand && lang && overlap(brand, lang) === 0, `${size.name}: the brand card and the language button do not overlap`);
    await p.tap('#btnPanel');
    await p.waitForTimeout(300);
    const [shot, ctl] = [await rect(p, '.shot'), await rect(p, '.controls')];
    expect(ctl && shot && inside(ctl, screen) && overlap(shot, ctl) === 0, `${size.name}: the open controls panel is on screen and clear of the shot card`);
    expect(p.errors.length === 0, `${size.name}: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  await browser.close();
  close();
}
for (const f of failures) console.log(`FAIL  ${f}`);
console.log(`${passed} passed, ${failures.length} failed`);
process.exitCode = failures.length ? 1 : 0;
