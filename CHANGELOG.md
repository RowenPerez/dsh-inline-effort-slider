# Changelog

## 1.3.0 — 2026-12-19

### Fixed

- **The remaining mid-drag hitch was level-boundary work, not pointer tracking.** In v1.2.0 `paintVisual` still updated the root accent custom property, `data-effort-id`, `data-effort-index`, the value label text and two ARIA attributes whenever the nearest level changed. Each of the three boundaries during a full Off→Max drag (including the middle boundary) therefore did DOM/style work while the pointer was still down and started five non-composited CSS transitions (four border-colour transitions plus the value-label colour transition, each 140 ms). This boundary-specific work was absent between boundaries; the previous aggregate frame metrics missed it because the headless test still met its frame deadline.
- v1.3.0 makes the drag paint path **transform-only**: `paintVisual` no longer calculates the nearest level or writes any label, ARIA, accent, dataset, transition or store state. The label, tint and ARIA value are rendered from committed state and change once the selection commits on release (or per keyboard step). The two colour transitions were removed.
- Validation from the real composer (DSH 0.3.0-rc.4, full desktop-profile clone, DPR 1.5): a continuous Off→Max drag produced 451 frames over 2.72 s with mean 6.06 ms, p95 6.2 ms, max 6.4 ms and no frame above 8.3 ms. During the drag: 0 React renders, 0 `directory.select()` calls, 0 commits, 0 layout passes, 0 root/label attribute or text mutations and 0 running animations at boundary samples. On release: 1 commit and 1 select, then the UI reported Max. See `PERF.md` for method, before/after raw data and limits.

### Changed

- Kept the v1.2.0 custom pointer-captured slider, native pointermove listener, rAF coalescing, transform updates and OKLCH gradient rail. The only drag-path change is that level-specific appearance updates now wait for commit.
- Added a regression test that fails if `paintVisual` regains `setProperty`, `setAttribute`, `textContent`, `dataset`, nearest-level calculation, palette sampling, commit calls or colour transitions.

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
