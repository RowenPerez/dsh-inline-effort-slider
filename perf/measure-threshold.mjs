/*
 * Boundary-aware drag profiler (development only).
 *
 *   $env:DSH_WEB_TOKEN_URL = 'http://127.0.0.1:<port>/?token=<token>'
 *   node perf/measure-threshold.mjs perf/results/boundary.json
 *
 * Records per-frame timestamps in original order, root/label DOM mutations,
 * the CSS transitions running at those mutations, layout/style/task metrics,
 * React render / selection / commit counters, and the level before/after.
 * The composer must already show a model with at least two effort levels.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const tokenUrl = process.env.DSH_WEB_TOKEN_URL;
if (!tokenUrl) throw new Error('Set DSH_WEB_TOKEN_URL to the tokenized local DSH Web URL');
const browserExe = process.env.DSH_BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
if (!fs.existsSync(browserExe)) throw new Error(`Browser not found: ${browserExe} (set DSH_BROWSER_EXE)`);
const outPath = process.argv[2] || 'perf-result.json';
const dpr = Number(process.env.DPR || '1.5');
const viewport = { width: 1414, height: 823 };

const browser = await chromium.launch({ executablePath: browserExe, headless: true, args: ['--no-first-run', '--no-default-browser-check'] });
const context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.goto(tokenUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(1800);
for (const label of ['继续', 'Continue']) {
  const button = page.getByRole('button', { name: label, exact: true });
  if (await button.count()) { await button.first().click(); await page.waitForTimeout(400); break; }
}
const range = page.locator('.dshes-range');
await range.waitFor({ state: 'visible', timeout: 40000 });
await page.waitForTimeout(700);
const cdp = await context.newCDPSession(page);
await cdp.send('Performance.enable');
const getMetrics = async () => { const { metrics } = await cdp.send('Performance.getMetrics'); return Object.fromEntries(metrics.map(metric => [metric.name, metric.value])); };
const state = async () => page.evaluate(() => {
  const root = document.querySelector('[data-dsh-inline-effort-slider]');
  const slider = document.querySelector('.dshes-range');
  return {
    ariaValueNow: slider?.getAttribute('aria-valuenow'),
    ariaValueText: slider?.getAttribute('aria-valuetext'),
    label: document.querySelector('[data-dshes-value]')?.textContent,
    effortId: root?.dataset.effortId,
    index: root?.dataset.effortIndex,
    busy: root?.dataset.busy,
    title: root?.title,
  };
});

// Start with the committed selection at the lowest advertised level. This
// setup (keyboard Home) is outside the measured drag.
await range.focus();
await page.keyboard.press('Home');
await page.waitForTimeout(700);
const startState = await state();
await page.evaluate(() => {
  const perf = window.__DSHES_PERF__;
  if (perf) for (const key of Object.keys(perf)) if (key !== 'scheme') perf[key] = 0;
});
const box = await range.boundingBox();
const y = box.y + box.height / 2;
const startX = box.x + 7;
const endX = box.x + box.width - 7;
const before = await getMetrics();

await page.evaluate(() => {
  const root = document.querySelector('[data-dsh-inline-effort-slider]');
  const valueLabel = document.querySelector('[data-dshes-value]');
  const probe = window.__DRAG_PROBE__ = { frames: [], marks: [], longtasks: [], sampling: true };
  const animationsAt = (el) => el ? el.getAnimations({ subtree: false }).map(a => a.transitionProperty || a.animationName || 'animation') : [];
  const snapshot = () => ({ animations: animationsAt(root), labelAnimations: animationsAt(valueLabel) });
  let last = performance.now();
  const tick = (time) => {
    probe.frames.push({ t: time, dt: time - last });
    last = time;
    if (probe.sampling) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) probe.longtasks.push({ start: entry.startTime, duration: entry.duration });
    }).observe({ entryTypes: ['longtask'] });
  } catch { /* optional */ }
  // Observing only the root attributes (not subtree) catches level-specific
  // style/dataset writes; per-frame transforms live on descendants.
  probe.rootObserver = new MutationObserver((records) => {
    for (const record of records) probe.marks.push({
      t: performance.now(), kind: 'root', attr: record.attributeName,
      value: root.getAttribute(record.attributeName), index: root.dataset.effortIndex,
      label: valueLabel?.textContent, ...snapshot(),
    });
  });
  probe.rootObserver.observe(root, { attributes: true, attributeFilter: ['style', 'data-effort-id', 'data-effort-index'] });
  probe.labelObserver = new MutationObserver(() => probe.marks.push({
    t: performance.now(), kind: 'label', index: root.dataset.effortIndex,
    label: valueLabel?.textContent, ...snapshot(),
  }));
  if (valueLabel) probe.labelObserver.observe(valueLabel, { childList: true, characterData: true, subtree: true });
  probe.start = performance.now();
});

await page.mouse.move(startX, y);
await page.mouse.down();
const t0 = Date.now();
for (let i = 1; i <= 450; i += 1) {
  const x = startX + (endX - startX) * (i / 450);
  await page.mouse.move(x, y);
}
const dragMs = Date.now() - t0;
const data = await page.evaluate(() => {
  const probe = window.__DRAG_PROBE__;
  probe.sampling = false;
  probe.rootObserver.disconnect();
  probe.labelObserver.disconnect();
  probe.end = performance.now();
  return { frames: probe.frames.slice(), marks: probe.marks.slice(), longtasks: probe.longtasks.slice() };
});
const mid = await getMetrics();
const perfDuring = await page.evaluate(() => (window.__DSHES_PERF__ ? JSON.parse(JSON.stringify(window.__DSHES_PERF__)) : null));
await page.mouse.up();
await page.waitForTimeout(300);
const after = await getMetrics();
const perfAfter = await page.evaluate(() => (window.__DSHES_PERF__ ? JSON.parse(JSON.stringify(window.__DSHES_PERF__)) : null));
await page.waitForTimeout(500);
const endState = await state();

const delta = (a, b) => Object.fromEntries(
  Object.keys(a).filter(key => Number.isFinite(a[key]) && Number.isFinite(b[key]))
    .map(key => [key, Number((b[key] - a[key]).toFixed(6))]),
);
const frames = data.frames.slice(1);
const values = frames.map(frame => frame.dt);
const sorted = [...values].sort((a, b) => a - b);
const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
// Group mutations that happen in the same frame/task. The before version has
// style + 2 dataset attrs + label mutation at each boundary.
const marks = [...data.marks].sort((a, b) => a.t - b.t);
const groups = [];
for (const mark of marks) {
  const last = groups[groups.length - 1];
  if (!last || mark.t - last.t > 4) groups.push({ t: mark.t, attrs: [mark.attr || mark.kind], index: mark.index, label: mark.label, animations: mark.animations, labelAnimations: mark.labelAnimations });
  else {
    last.attrs.push(mark.attr || mark.kind);
    last.index = mark.index;
    last.label = mark.label;
    if (mark.animations?.length && !last.animations?.length) last.animations = mark.animations;
    if (mark.labelAnimations?.length && !last.labelAnimations?.length) last.labelAnimations = mark.labelAnimations;
  }
}
const report = {
  startState, endState, dragMs, dpr, viewport, frames, marks: groups,
  frameStats: {
    count: values.length,
    mean: values.reduce((a, b) => a + b, 0) / Math.max(1, values.length),
    p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted.length ? Math.max(...values) : 0,
    over8_3ms: values.filter(x => x > 8.3).length,
    over16_7ms: values.filter(x => x > 16.7).length,
    over33ms: values.filter(x => x > 33).length,
  },
  perfDuring, perfAfter,
  metricsDuring: delta(before, mid), metricsRelease: delta(mid, after),
  longtasks: data.longtasks, errors,
};
fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  startState, endState, dragMs, frameStats: report.frameStats,
  marks: groups.map(g => ({ t: +g.t.toFixed(1), attrs: g.attrs, index: g.index, label: g.label, animations: g.animations, labelAnimations: g.labelAnimations })),
  perfDuring, perfAfter,
  metricsDuring: {
    TaskDuration: report.metricsDuring.TaskDuration,
    ScriptDuration: report.metricsDuring.ScriptDuration,
    LayoutDuration: report.metricsDuring.LayoutDuration,
    LayoutCount: report.metricsDuring.LayoutCount,
    RecalcStyleDuration: report.metricsDuring.RecalcStyleDuration,
    RecalcStyleCount: report.metricsDuring.RecalcStyleCount,
  },
  errors,
}, null, 2));
await browser.close();
