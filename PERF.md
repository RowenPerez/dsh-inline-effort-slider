# Drag performance investigation

This document records the measurements across v1.1.0 → v1.3.0. Two different problems were found. **v1.1.0 was not re-rendering React and was not calling `directory.select()` while dragging**; its cost was the native `<input type="range">` itself plus the per-frame style invalidation used to paint it. v1.2.0 removed that but still did level-specific DOM/style work at every threshold; that was the source of the remaining mid-drag hitch.

## v1.3.0 — the remaining hitch was level-boundary work

After v1.2.0, a drag still paused once when crossing a level. The rAF interval summary in the earlier runs looked smooth, so the frame timer alone could not locate it. I instrumented the actual DOM while the pointer was held:

- A `MutationObserver` watched the slider root's `style`/`data-effort-*` attributes and the value label's text. During one Off→Max drag, v1.2.0 produced **three grouped boundary mutation events** (Off→Low, Low→High, High→Max); there were no groups between boundaries.
- Each group came from the `shownIndexRef !== near` branch in `paintVisual`. It changed the root `--dshes-accent` style, two data attributes, the label text and two ARIA attributes while the pointer was still down.
- In the observer callback at each boundary, `getAnimations()` showed the colour changes were animated: four `CSSTransition` entries for `border-top/right/bottom/left-color` plus one for the label's `color`, all 140 ms. These transitions were absent between boundaries. On a real compositor that non-composited border/text animation is extra work exactly when the user reaches a level.

**v1.3.0 changes the paint path to transforms only.** `paintVisual` no longer computes the nearest level and no longer writes the label, ARIA, accent, dataset, transitions, React state or model store. The label, tint and ARIA value are rendered by React from committed state and change once when the drag commits on release (or on a keyboard step). The two colour transitions were removed. Crossing a boundary now performs exactly the same three transform writes as crossing any other pixel.

Same profiler, same full desktop-profile clone at DPR 1.5, same continuous Off→Max drag:

| during the drag | v1.2.0 | v1.3.0 |
|---|---:|---:|
| frames / drag time | 454 / 2.743 s | 451 / 2.724 s |
| frame mean / p95 / max | 6.06 / 6.2 / 6.3 ms | 6.06 / 6.2 / 6.4 ms |
| frames over 8.3 ms | 0 | 0 |
| root/label mutation groups at boundaries | **3** | **0** |
| running CSS transitions observed at boundaries | 5 per group | **0** |
| React renders during drag | 0 | 0 |
| `directory.select()` calls / commits during drag | 0 / 0 | 0 / 0 |
| `LayoutCount` / `LayoutDuration` | 6 / 0.00242 s | **0 / 0 s** |
| `RecalcStyleCount` / `RecalcStyleDuration` | 461 / 0.11304 s | 452 / 0.09883 s |
| `ScriptDuration` / `TaskDuration` | 0.1908 / 0.6759 s | **0.1891 / 0.6467 s** |
| after release | 1 commit, 1 select | **1 commit, 1 select**, 4 React renders, state Max |

Raw files: [`perf/results/v1.2.0-threshold-before.json`](perf/results/v1.2.0-threshold-before.json) and [`perf/results/v1.3.0-threshold-after.json`](perf/results/v1.3.0-threshold-after.json). The harness is [`perf/measure-threshold.mjs`](perf/measure-threshold.mjs).

**Limits of this reproduction.** The headless Chromium harness did not report dropped rAF intervals in either version (p95 stayed 6.2 ms). What it reproducibly exposed was the boundary-specific DOM/style/CSS-transition work and its disappearance. The real user's subjective hitch could not be manually observed from this automation; the evidence that v1.3.0 targets the right trigger is that the boundary-specific work is the only work that differed at the reported moment, and it is now gone. A final manual desktop drag was not available for confirmation.

## Environment and method

- Windows, DeepSeek Harness `0.3.0-rc.4`, the real Web client served by a local DSH host.
- A clone of the installed `desktop` profile with the full current plugin set (browser, market, sidebar, computer-use, prompt helper, this slider). The Electron-owned `desktop` profile cannot be served by a second host, so the clone uses the same package manifest and dependency tree.
- A fresh, empty conversation owned by that test host, with the composer slider rendered in its real `conversation.input.right` slot.
- Headless Microsoft Edge 159 / Chromium via Playwright Core 1.66.0. The v1.1.0/v1.2.0 baseline used a 1440×900 viewport at DPR 1. The v1.3.0 threshold comparison used 1414×823 at DPR 1.5 to match the physical-size Desktop window.
- The script sends 451 `pointermove` events at the compositor's own frame cadence (about 6.2 ms, 2.8 s) while holding the primary button down and ending at the right edge of the track. It starts from the currently selected highest level and the pointer-down itself moves the continuous thumb to the lowest level before dragging to the highest.
- Browser metrics are deltas of Chrome DevTools `Performance.getMetrics` over the drag. Frame intervals come from a `requestAnimationFrame` loop. Counters come from the plugin's `window.__DSHES_PERF__` object (reset immediately before pointer-down).
- The raw JSON files are in [`perf/results/`](perf/results/). The basic drag harness is [`perf/measure-drag.mjs`](perf/measure-drag.mjs); the boundary-aware per-frame harness is [`perf/measure-threshold.mjs`](perf/measure-threshold.mjs).

A control run inserted a plain native `<input type="range" min="0" max="1000" step="1">` into **the same composer tool row**, next to the slider, and dragged it with the same loop. It isolates the cost of the native control and the host's composer listeners from the plugin's styling.

## Results

Drag: 451 pointer moves over about 2.8 s, same DSH profile and same tool-row location.

| metric during the drag | v1.1.0 native slider | v1.2.0 custom slider | plain native control in the same row |
|---|---:|---:|---:|
| React renders | 0 | 0 | — |
| `directory.select()` calls | 0 | 0 | — |
| pointer / input events | 451 input | 450 pointer moves, 450 rAF paints | 438 input |
| main-thread `TaskDuration` | 0.932 s | 0.776 s | 0.667 s |
| `ScriptDuration` | 0.128 s | 0.210 s | 0.099 s |
| `LayoutDuration` | 0.138 s | **0.003 s** | 0.134 s |
| `LayoutCount` | **456** | **8** | 438 |
| `RecalcStyleDuration` | 0.204 s | 0.138 s | 0.019 s |
| `RecalcStyleCount` | **921** | **476** | 463 |
| rAF interval p50 / p95 | 6.1 / 6.2 ms | 6.1 / 6.2 ms | 6.1 / 6.2 ms |

On pointer-up both slider versions record one commit. When the release ends on a different level, the commit path calls `directory.select({ provider, model, reasoningEffort })` once; the selection payload is unchanged. A separate run starting at `Off` and released at `Max` recorded `commits: 1`, `selectCalls: 1`, and the UI moved to `Max`. Home and End each moved one advertised level and committed once. A drag released 120 px beyond the track also produced exactly one select.

The overall shape is clear:

1. **React was already innocent in v1.1.0.** Zero renders and zero select calls during the drag. The rAF path was doing its job of not touching React state.
2. **The native range was the source of the per-input layout.** Both the v1.1.0 slider and the plain control show ~440 layout passes for ~450 input events. Replacing the native range with a custom pointer-driven control removes almost all of them.
3. **The plugin's per-frame CSS variables drove style recalculation.** v1.1.0 wrote `--dshes-accent` and `--dshes-progress` on the root every frame; those feed `color-mix()` borders, a multi-stop gradient background and a shadow. That produced 921 recalculations in v1.1.0, versus 463 for the plain control (whose recalcs are cheap). v1.2.0 writes two transforms per frame for the cover and thumb, plus the thumb's counter-translated gradient slice, with simpler color rules: 476 recalcs, less style time.
4. **The remaining cost is JavaScript/paint, not layout.** The custom pointer handler and three transform writes are real work, which is why `ScriptDuration` is higher than the native control. The tradeoff is fewer layouts and less total task time than v1.1.0. There is still a small gap to a completely unstyled native range; the most visible part of that is the required gradient rail/paint.

## Frame-pacing caveat

Both the baseline and the final run report a single ~79–85 ms interval at the **last** sampled frame, exactly when the harness reads the live frame array and DevTools metrics while the pointer is still down. The same tail appears in the plain-control run, while the stripped-profile runs do not show it; it is treated as instrumentation/GC noise, not as a slider frame. p50/p95 remain 6.1/6.2 ms before that read. The measurements describe engine work; they do not prove subjective feel. The v1.3.0 drag has not yet been manually accepted on the user's desktop (the user was not available for the final drag test). No claim of passed manual acceptance is made here.

## Why a custom slider instead of another native-range tweak

A native range can receive one input event per pointer update. The browser lays out the range's internal thumb on these updates. No amount of throttling `onChange` can remove that browser cost while keeping the native control continuous. Conversely, the custom control needs only transforms:
- pointer capture keeps `pointermove` and release flowing even when the pointer leaves the 82 px track;
- a native `pointermove` listener avoids React's synthetic-event path on the hot loop;
- `requestAnimationFrame` coalesces bursts; the selected store is not touched until release;
- a single global `pointerup` fallback and a `dragging` ref make the release idempotent;
- the rail, cover and thumb are small composited layers, and only their transforms change in the hot loop.

The custom control exposes `role="slider"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` and `aria-orientation`; arrow keys, PageUp/PageDown, Home and End snap by one level and commit once. The visual palette is unchanged: OKLCH hue 250° → 274° → 298° → 322° → 346°, lightness 0.72 → 0.75, chroma 0.14–0.18.
