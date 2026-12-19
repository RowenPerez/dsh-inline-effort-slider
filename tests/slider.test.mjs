import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

let loaded = null;
globalThis.window = {
  __ModuleLoader__: {
    load(spec) { loaded = spec; },
  },
};

const fakeReact = {
  createElement: () => null,
  useCallback: fn => fn,
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: fn => fn(),
  useRef: value => ({ current: value }),
  useState: value => [typeof value === 'function' ? value() : value, () => {}],
  useSyncExternalStore: (_subscribe, get) => get(),
  Fragment: Symbol('Fragment'),
};
const fakeRequire = id => {
  assert.equal(id, 'react');
  return fakeReact;
};

await import(pathToFileURL(resolve(import.meta.dirname, '../client.js')).href);
assert.equal(loaded.id, 'dsh-inline-effort-slider');
const plugin = loaded.factory(fakeRequire);
const {
  levelsOf, effectiveLevel, selectionForEffort,
  paletteAt, effortPaletteFor, nearestLevelIndex, rangeValueForLevel, rangeValueAtClientX,
} = plugin.__internals;

const state = {
  current: { provider: 'example', model: 'think-model', reasoningEffort: 'high' },
  pending: null,
  groups: [{
    id: 'example',
    models: [{
      id: 'think-model',
      reasoning: {
        defaultEffort: 'medium',
        efforts: [
          { id: 'off', name: 'Off' },
          { id: 'low', name: 'Low' },
          { id: 'medium', name: 'Medium' },
          { id: 'high', name: 'High' },
          { id: 'max', name: 'Max' },
        ],
      },
    }, { id: 'plain-model' }],
  }],
};

assert.deepEqual(levelsOf(state).map(level => level.id), ['off', 'low', 'medium', 'high', 'max']);
assert.equal(effectiveLevel(state, levelsOf(state)), 'high');
assert.equal(effectiveLevel({ ...state, current: { provider: 'example', model: 'think-model' } }, levelsOf(state)), 'medium');
assert.equal(effectiveLevel({ ...state, pending: { provider: 'example', model: 'think-model', reasoningEffort: 'max' } }, levelsOf(state)), 'max');
assert.deepEqual(selectionForEffort(state.current, 'low'), { provider: 'example', model: 'think-model', reasoningEffort: 'low' });
assert.deepEqual(levelsOf({ ...state, current: { provider: 'example', model: 'plain-model' } }), []);
assert.deepEqual(levelsOf({ ...state, current: null }), []);

// Perceptual accent: low → high follows one ordered hue path with nearly
// constant lightness/chroma; four levels land on evenly spaced hue stops.
const samples = [0, 0.25, 0.5, 0.75, 1].map(paletteAt);
for (let i = 1; i < samples.length; i += 1) {
  assert.ok(samples[i].h > samples[i - 1].h, 'hue should advance monotonically');
  assert.ok(Math.abs(samples[i].l - samples[i - 1].l) < 0.02, 'lightness should not jump');
  assert.ok(Math.abs(samples[i].c - samples[i - 1].c) < 0.03, 'chroma should not jump');
}
const graded = effortPaletteFor(levelsOf(state));
assert.equal(graded.colors.length, 5);
assert.match(graded.rail, /^linear-gradient\(90deg, .*100\.00%\)$/);
assert.match(graded.colors[0], /^oklch\(/);
assert.match(graded.colors[4], /^oklch\(/);
const hueGaps = graded.colors.slice(1).map((_, i) => {
  const h = color => Number(color.match(/([0-9.]+)\)$/)[1]);
  return h(graded.colors[i + 1]) - h(graded.colors[i]);
});
assert.ok(Math.max(...hueGaps) - Math.min(...hueGaps) < 0.2, 'hue stops should be evenly spaced');

// The native range is a 0..1000 continuous control; only the snap boundaries
// and final destination are discrete, and commits happen once on release.
assert.equal(rangeValueForLevel(0, 4), 0);
assert.equal(rangeValueForLevel(1, 4), 333);
assert.equal(rangeValueForLevel(2, 4), 667);
assert.equal(rangeValueForLevel(3, 4), 1000);
assert.equal(nearestLevelIndex(0, 4), 0);
assert.equal(nearestLevelIndex(166, 4), 0);
assert.equal(nearestLevelIndex(167, 4), 1);
assert.equal(nearestLevelIndex(1000, 4), 3);
assert.equal(nearestLevelIndex(500, 4), 2);

// Custom slider geometry: the 14px thumb travels inside the 82px track.
// Coordinates outside either end must clamp instead of throwing or escaping.
assert.equal(rangeValueAtClientX(107, 100, 82), 0);
assert.equal(rangeValueAtClientX(175, 100, 82), 1000);
assert.equal(rangeValueAtClientX(141, 100, 82), 500);
assert.equal(rangeValueAtClientX(-500, 100, 82), 0);
assert.equal(rangeValueAtClientX(999, 100, 82), 1000);
assert.equal(rangeValueAtClientX(141, 100, 10), 0);

// Regression guard for the v1.2.0 replacement: dragging no longer uses the
// browser's native range control (which laid out on every pointer update) and
// instead drives compositor transforms on a custom role=slider with capture.
const source = readFileSync(resolve(import.meta.dirname, '../client.js'), 'utf8');
assert.match(source, /role: 'slider'/);
assert.doesNotMatch(source, /type: 'range'/);
assert.match(source, /setPointerCapture\(/);
assert.match(source, /requestAnimationFrame\(/);

// Regression guard for the reported mid-drag hitch: the per-frame paint path
// must be transform-only. Nothing level-specific (label, aria, accent var,
// dataset, nearest-level calculation or selection) may happen until release.
const paintStart = source.indexOf('function paintVisual(rawValue) {');
const paintEnd = source.indexOf('function snapAndCommit(rawValue)');
assert.ok(paintStart > 0 && paintEnd > paintStart, 'paintVisual block should exist');
const paintBody = source.slice(paintStart, paintEnd);
assert.match(paintBody, /\.style\.transform/);
assert.doesNotMatch(paintBody, /setProperty|setAttribute|textContent|dataset|nearestLevelIndex|paletteAt|commit\(/);
assert.doesNotMatch(source, /transition:\s*(border-color|color)/);

assert.ok(plugin.inject.includes('slots'));
assert.ok(plugin.inject.includes('modelDirectories'));
assert.equal(typeof plugin.apply, 'function');
console.log('slider tests passed');
