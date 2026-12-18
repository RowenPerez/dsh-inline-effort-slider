# Changelog

## 1.2.0 — 2026-12-18

### Fixed

- **The remaining drag stutter was the native range control, not React or selection.** Measured in the real DSH composer (full installed plugin set): v1.1.0 had **0 React renders** and **0 `directory.select()` calls** during 451 pointer moves, but the native `<input type="range">` still ran one layout per input event and our per-frame inherited CSS custom properties caused about **921 style recalculations** in 2.8 s. A plain native range inserted into the same tool row showed the same ~440 layouts but far cheaper style work, isolating the extra cost.
- Replaced the native range with a small custom `role="slider"` control. Pointer capture handles drags beyond the 82 px track; a native `pointermove` listener coalesces into one `requestAnimationFrame` paint; each frame only writes transforms for the gradient cover, thumb and thumb gradient slice (no React state, no layout reads, no `directory.select()`). Pointer-up/pointer-cancel and the global release fallback commit exactly once.
- Full-profile comparison (v1.1.0 → v1.2.0): layout count **456 → 8**, layout time **0.138 s → 0.003 s**, style recalculations **921 → 476**, main-thread task time **0.932 s → 0.776 s** for the same drag. Frame p50/p95 stayed **6.1/6.2 ms**; see `PERF.md` for method, controls and limitations.

### Changed

- Kept the exact OKLCH aurora: 250° → 274° → 298° → 322° → 346°, lightness 0.72 → 0.75, chroma 0.14–0.18, continuous 0..1000 quantization and snap. The rail is a static full-width gradient; the thumb samples the matching slice and remains continuously colored while moving. Border and value text follow the nearest level accent with a short transition.
- Keyboard handling remains per press and commits once: Left/Right/Up/Down, PageUp/PageDown, Home and End. The custom slider exposes `role="slider"`, `aria-valuemin/max/now/valuetext`, `aria-orientation` and the localized accessible name.
- Development instrumentation is available as `window.__DSHES_PERF__` (render, pointer-move, rAF-paint, transform, commit and select counts) and is documented in `PERF.md`.
- Tests now cover pointer coordinate clamping/geometry in addition to the palette and snapping checks, plus static regression guards against reintroducing a native range.

## 1.1.0 — 2026-12-18

- **Smooth continuous drag.** The range is now an uncontrolled continuous 0..1000 native control. During a drag the thumb, progress rail, accent color and level label are painted imperatively in a `requestAnimationFrame` callback; pointer movement performs no React render and sends no `directory.select()` RPC. The nearest level is snapped and committed exactly once on pointer-up, or once per key press for keyboard control.
- **Per-level gradient colors.** Added a cool-to-warm OKLCH aurora (blue → periwinkle → violet → orchid → rose) with evenly spaced hue stops. Each advertised reasoning level gets its own accent color; the thumb, border, value label and progress rail tint smoothly as the continuous thumb moves between levels. The unfilled rail remains theme-neutral, so the component still works in light and dark themes.
- Removed the high-frequency controlled-input/pending-store feedback loop that made dragging stutter, without changing the selection payload or slot placement.
- Fixed the range being unusable for multi-level keyboard stepping after switching to a continuous control; Left/Up/PageUp, Right/Down/PageDown, Home and End now snap by one advertised level and commit once.

## 1.0.0 — 2026-12-18

- Initial public release.
- Adds an in-flow native range slider to the DeepSeek Harness composer tool row.
- Reads the current model's actual `reasoning.efforts` from the official model directory.
- Selects levels through the same per-session `ModelDirectory.select()` used by the built-in model menu.
- Shows the live effort name, pending state and accessible error feedback.
- Includes English/Chinese display metadata, original icon, screenshot and tests.
