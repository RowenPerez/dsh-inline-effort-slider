/*
 * Development-only drag profiler. Install `playwright-core` separately
 * (the plugin itself has no runtime or dev dependencies), start a DSH Web
 * profile with this plugin installed, and pass its tokenized URL:
 *
 *   $env:DSH_WEB_TOKEN_URL = 'http://127.0.0.1:<port>/?token=<token>'
 *   node perf/measure-drag.mjs perf/results/run.json
 *
 * Optional: DSH_BROWSER_EXE to point at another Chromium executable.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const tokenUrl = process.env.DSH_WEB_TOKEN_URL;
if (!tokenUrl) throw new Error('Set DSH_WEB_TOKEN_URL to the tokenized local DSH Web URL');
const browserExe = process.env.DSH_BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
if (!fs.existsSync(browserExe)) throw new Error(`Browser not found: ${browserExe} (set DSH_BROWSER_EXE)`);
const outPath = process.argv[2] || 'perf-result.json';

const browser = await chromium.launch({ executablePath: browserExe, headless: true, args: ['--no-first-run', '--no-default-browser-check'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.goto(tokenUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(1800);

for (const label of ['继续', 'Continue']) {
  const button = page.getByRole('button', { name: label, exact: true });
  if (await button.count()) {
    await button.first().click();
    await page.waitForTimeout(400);
    break;
  }
}

const range = page.locator('.dshes-range');
await range.waitFor({ state: 'visible', timeout: 40000 });
await page.waitForTimeout(600);

const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
const getMetrics = async () => {
  const { metrics } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map(metric => [metric.name, metric.value]));
};
const state = async () => page.evaluate(() => {
  const root = document.querySelector('[data-dsh-inline-effort-slider]');
  const slider = document.querySelector('.dshes-range');
  return {
    ariaValueNow: slider?.getAttribute('aria-valuenow'),
    ariaValueText: slider?.getAttribute('aria-valuetext'),
    label: document.querySelector('[data-dshes-value]')?.textContent,
    effortId: root?.dataset.effortId,
    dragging: root?.dataset.dragging || null,
  };
});
const resetPerf = async () => page.evaluate(() => {
  const perf = window.__DSHES_PERF__;
  if (!perf) return false;
  for (const key of Object.keys(perf)) if (key !== 'scheme') perf[key] = 0;
  return true;
});
const readPerf = async () => page.evaluate(() => (window.__DSHES_PERF__ ? JSON.parse(JSON.stringify(window.__DSHES_PERF__)) : null));

const box = await range.boundingBox();
const y = box.y + box.height / 2;
const startX = box.x + 7;
const endX = box.x + box.width - 7;
const initial = await state();
await resetPerf();
const before = await getMetrics();

await page.evaluate(() => {
  window.__frames = [];
  window.__longtasks = [];
  window.__sampling = true;
  window.__moves = 0;
  window.__onMove = () => { window.__moves += 1; };
  window.addEventListener('pointermove', window.__onMove, { capture: true, passive: true });
  let last = performance.now();
  const tick = (time) => {
    window.__frames.push(time - last);
    last = time;
    if (window.__sampling) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longtasks.push({ start: entry.startTime, duration: entry.duration });
    }).observe({ entryTypes: ['longtask'] });
  } catch {
    /* longtask observation is optional */
  }
  window.__start = performance.now();
});

await page.mouse.move(startX, y);
await page.mouse.down();
await page.waitForTimeout(40);
const lowState = await state();
const t0 = Date.now();
for (let i = 1; i <= 450; i += 1) {
  const x = startX + (endX - startX) * (i / 450);
  await page.mouse.move(x, y);
}
const dragMs = Date.now() - t0;
const data = await page.evaluate(() => {
  window.__sampling = false;
  window.removeEventListener('pointermove', window.__onMove, { capture: true });
  return {
    frames: window.__frames.slice(),
    longtasks: window.__longtasks.slice(),
    moves: window.__moves,
    start: window.__start,
    end: performance.now(),
  };
});
const mid = await getMetrics();
const perfDuring = await readPerf();
await page.mouse.up();
await page.waitForTimeout(180);
const after = await getMetrics();
const perfAfter = await readPerf();
await page.waitForTimeout(700);
const endState = await state();

const delta = (a, b) => Object.fromEntries(
  Object.keys(a).filter(key => Number.isFinite(a[key]) && Number.isFinite(b[key]))
    .map(key => [key, Number((b[key] - a[key]).toFixed(6))]),
);
const frames = data.frames.slice(1).sort((a, b) => a - b);
const q = (p) => frames[Math.min(frames.length - 1, Math.floor(frames.length * p))];
const report = {
  initial,
  lowState,
  endState,
  dragMs,
  pagePointerMoves: data.moves,
  frames,
  frameStats: {
    count: frames.length,
    mean: frames.reduce((sum, value) => sum + value, 0) / Math.max(1, frames.length),
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: frames.length ? Math.max(...frames) : 0,
  },
  longtasks: data.longtasks,
  perfDuring,
  perfAfter,
  metricsDuring: delta(before, mid),
  metricsRelease: delta(mid, after),
  errors,
};
fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  initial, lowState, endState, dragMs,
  frameStats: report.frameStats,
  perfDuring, perfAfter,
  metricsDuring: {
    TaskDuration: report.metricsDuring.TaskDuration,
    ScriptDuration: report.metricsDuring.ScriptDuration,
    LayoutDuration: report.metricsDuring.LayoutDuration,
    LayoutCount: report.metricsDuring.LayoutCount,
    RecalcStyleDuration: report.metricsDuring.RecalcStyleDuration,
    RecalcStyleCount: report.metricsDuring.RecalcStyleCount,
  },
}, null, 2));
await browser.close();
