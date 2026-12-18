import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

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
const { levelsOf, effectiveLevel, selectionForEffort } = plugin.__internals;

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

assert.ok(plugin.inject.includes('slots'));
assert.ok(plugin.inject.includes('modelDirectories'));
assert.equal(typeof plugin.apply, 'function');
console.log('slider tests passed');
