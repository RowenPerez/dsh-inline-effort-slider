# Changelog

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
