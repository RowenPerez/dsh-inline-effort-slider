# Inline effort slider for DeepSeek Harness

English | [中文](README.zh.md)

A small reasoning-effort slider that lives **inside the DeepSeek Harness composer tool row**. The thumb follows the pointer continuously, shifting through a cool-to-warm palette as it moves; release to snap to the nearest advertised level. No model-menu click, no confirmation dialog, no Apply button.

![The v1.3.0 slider in the DSH composer at High, with its blue-to-rose gradient rail and continuously colored thumb](assets/screenshot-1.png)

The screenshot is from the real DSH Desktop window with the v1.3.0 bundle active.

### Verified behavior (selection path, unchanged since v1.0.0)

On the test machine (DSH `0.3.0-rc.4`, DeepSeek account route) the installed UI showed the slider inside the composer at `High`. The live session log then recorded actual request headers using **`reasoningEffort: "low"`**, **`"high"`**, and **`"max"`** after slider changes — the highest stop was reached by moving the slider, and the setting was restored to `High` afterwards. The slot registry confirmed the occupant `dsh-inline-effort-slider:inline-effort-slider` was `active: true`. This verifies that the value is not merely drawn: the official session selection and the next model request use the chosen level.

### v1.3.0 — the mid-drag hitch was level-boundary work

The v1.2.0 custom slider removed the native-range layout, but dragging still hitched once when crossing a level. The remaining trigger was in `paintVisual`: whenever the nearest level changed it still updated the root `--dshes-accent` custom property, `data-effort-id`, `data-effort-index`, the value label and two ARIA attributes while the pointer was down. A MutationObserver holding the pointer mid-drag recorded those updates at each of the three boundaries in a full drag; immediately after a boundary, `getAnimations()` reported **four border-colour CSS transitions plus a value-label colour transition, each 140 ms**. Those transitions were absent between boundaries. The previous aggregate frame metrics missed this because the headless test still met its frame deadline.

v1.3.0 makes the paint path **transform-only**. `paintVisual` no longer computes the nearest level or writes any label, ARIA, dataset, accent, transition, React state or store state. The label, tint and ARIA value come from committed React state and change once on release (or per keyboard step); the two colour transitions were removed. Crossing a level boundary now performs exactly the same work as crossing any other pixel.

Validation on DSH 0.3.0-rc.4 with the full desktop-plugin set at DPR 1.5: a continuous **Off→Max** drag produced **451 frames over 2.72 s**, mean 6.06 ms, p95 6.2 ms, max 6.4 ms, with **no frame above 8.3 ms**. During the drag: **0 React renders, 0 `directory.select()` calls, 0 commits, 0 layout passes, 0 root/label mutations and 0 running animations**. On release: **1 commit, 1 select**, and the UI updated to `Max`. Raw before/after data is in [PERF.md](PERF.md).

### v1.2.0 — measured root cause and custom slider (history)

After v1.1.0, the continuous native range still felt wrong. Profiling the real composer with the full plugin set (451 pointer moves over about 2.8 s) gave hard evidence that the hot path was **not React and not the selection store**: during the drag there were **0 React renders** and **0 `directory.select()` calls**. The costs were the native range's own layout on every input event, plus the inherited CSS custom properties written by every animation frame:

- v1.1.0: 451 input events, 456 layouts, 921 style recalculations, 0.138 s layout time, 0.204 s style time, 0.932 s main-thread task time.
- A plain native range inserted into the same tool row: 438 layouts but only 0.019 s style time. That isolates the native-range layout cost and the plugin's extra style invalidation.
- v1.2.0 custom slider: **8 layouts** (0.003 s), **476 style recalculations**, **0.776 s task time** for the same drag. Frame p50/p95 were 6.1/6.2 ms.

The complete method, control experiment, raw numbers and limitations are in [PERF.md](PERF.md).

**Fix.** The native `<input type="range">` is replaced by a custom `role="slider"`. It captures the pointer, listens to native `pointermove` events (no React synthetic-event dispatch on the hot loop), and coalesces moves into one `requestAnimationFrame`. Each frame writes only transforms for the gradient cover, thumb and the thumb's gradient slice; there is no React state write, no layout read and no store call during the drag. Pointer-up snaps to the nearest real level and calls the unchanged official selection payload once. Keyboard arrows, PageUp/PageDown, Home and End do the same once per key. A global pointer-up fallback plus pointer capture makes release idempotent, including drags that leave the 82 px track.

**Gradient unchanged.** The rail still uses the OKLCH aurora 250° → 274° → 298° → 322° → 346° with lightness 0.72 → 0.75 and chroma 0.14–0.18. It is now a static full-width gradient; the moving cover reveals it and the thumb displays the matching gradient slice under its position, so the thumb stays continuously colored while moving. Border and value-label colors are rendered from committed state after release; no colour transition runs during the drag.

Even before v1.3.0 the headless harness did not report dropped rAF intervals; the boundary-specific DOM/style/transition work was the reproducible trigger it had missed. Manual desktop drag acceptance was still not performed by the user at publication time, so no claim of passed manual feel is made here.

## What it does

- **Inline, in flow:** adds one compact control to the composer's right-hand tool row. It sits before the prompt-enhance button and never overlays the editor, model trigger, microphone or send button. When the row gets tight, the host's own responsive model trigger can collapse to its icon while the slider stays readable; on narrow viewports the caption is hidden and the range narrows.
- **Continuous drag, one commit on release:** thumb, cover and gradient slice move as compositor-friendly transforms in animation frames while the pointer moves; releasing snaps to the nearest real level and submits one selection. There is no extra click or menu visit.
- **Shows the current level:** the committed effort name from DSH's own model catalog is printed beside the track (for example `High`). It changes once on release in lockstep with the selection, not at every threshold mid-drag. While the selection is being saved, a small accent dot and `data-busy="true"` mark the pending state.
- **Uses only the model's real levels:** the plugin never hard-codes `low` / `medium` / `high` / `max`. It reads the current entry's `reasoning.efforts` from DSH's official model directory, in the exact order and with the exact names supplied by the host. Models without adjustable reasoning efforts show no control.
- **Same selection path as the built-in menu:** the full `{ provider, model, reasoningEffort }` selection is submitted through the per-session official `ModelDirectory.select()`. That is the same state the native model menu reads and the same path that persists the selection for future requests. The provider and model are left unchanged.
- **Next request uses it:** the choice is written to the current session and applies at the next prompt-assembly boundary. A step that is already running keeps the effort it started with, by DSH's normal semantics.
- **Keyboard accessible:** the custom `role="slider"` responds to Left/Right/Up/Down, PageUp/PageDown, Home and End, and exposes the official effort name as its accessible value text. When the model changes, the control follows the new model's advertised levels automatically.
- **Failure is visible:** a rejected selection keeps/reverts to the last committed level and shows a small `!` badge with the error in its title/accessible name. It never blocks the composer.

## Requirements

- DeepSeek Harness `^0.3.0-rc.4` (the version this plugin was developed and verified against; Web or Desktop's Web client).
- The official model-selection client package, which is part of the base DSH web app in that version (`@deepseek-ai/dsh-client-ui-model-selection`).
- Node.js `>= 22` only for installing the bundled package or running its checks. The repository has no runtime dependencies and no build step.

## Install on a new computer

### From the plugin marketplace (after it is listed)

1. Install or update DeepSeek Harness so its version is `0.3.0-rc.4` or later in the `0.3.x` line.
2. Open **Plugins → Plugin market** and search for **`inline effort slider`** or **`思考深度滑块`**.
3. Install **Inline effort slider**.
4. Open a conversation. The slider appears in the composer's bottom tool row, beside the model controls. If the open window does not show it immediately, restart DSH once.

### From GitHub Releases

Download the tarball attached to the [latest Release](https://github.com/RowenPerez/dsh-inline-effort-slider/releases/latest) and add it to your DSH profile:

```sh
dsh plugin --profile desktop add https://github.com/RowenPerez/dsh-inline-effort-slider/releases/download/v1.3.0/dsh-inline-effort-slider-1.3.0.tgz
```

Use `web` in place of `desktop` if that is your active DSH profile.

### From the GitHub source

Requires `git` and a current DSH CLI:

```sh
dsh plugin --profile desktop add github:RowenPerez/dsh-inline-effort-slider
```

### From this folder in a checkout or unpacked release

```sh
cd dsh-inline-effort-slider
dsh plugin --profile desktop add "$PWD"
```

For a first installation, restart Harness once if the slider does not appear. After later `client.js` edits in a locally linked checkout, DSH's Client HMR normally swaps the module in place.

## Usage

1. Type your message in the composer as usual, or prepare a draft in an empty composer.
2. Find the pill labelled **思考深度** / **Thinking depth** on the right side of the composer's bottom tool row (directly in the conversation input area).
3. Drag the thumb left or right. It follows the cursor continuously while the rail, border, value text and nearest-level label change color. Release to snap to the nearest level; that one drop commits the new effort, with no extra click.
4. Press Enter to send your draft normally. No extra click or menu visit is needed.

The slider is not an overlay: it is rendered as an in-flow slot child of `conversation.input.right`, so text area height, the caret, attachments, microphone and send/stop button are untouched. When a model has only one effort (or none), the component returns `null` rather than showing a useless disabled control.

## Compatibility and limitations

| Item | Detail |
|---|---|
| Verified DSH | `0.3.0-rc.4`, Windows Desktop Web client |
| Declared range | `engines.dsh: ^0.3.0-rc.4` |
| Where shown | Chat composer tool row; conversation sessions |
| Levels | Dynamically from the selected model's `reasoning.efforts`; never invented by the plugin |
| Persistence | Session model-selection store, via the official directory |
| Mid-run requests | A running step keeps its original effort; the change applies to the next request |
| Models without reasoning metadata | No slider is shown |
| Non-conversation surfaces | No slider; this is a composer control |

## Privacy and data handling

The plugin is a local UI component. It sends no network requests, adds no agent tools, reads no prompt text or attachments, writes no credentials, and adds no telemetry. It only reads the current model's catalog entry and calls the same local DSH model-selection service the official model selector calls. Disable or remove the bundle and the control disappears; DSH's built-in model selector keeps working unchanged.

## How it works

`client.js` registers a single component into the list slot `conversation.input.right` at `order: 40`, with row id `inline-effort-slider`.

1. Resolve the official per-session directory with `ctx.modelDirectories.directoryFor(sessionId)`.
2. Subscribe to its snapshot with React `useSyncExternalStore`.
3. Find the selected model in the snapshot's `groups`, read `model.reasoning.efforts` and `model.reasoning.defaultEffort`.
4. On pointer-up (or a keyboard step), snap to the nearest level and call `directory.select({ provider, model, reasoningEffort: level.id })` once; let that one official store drive the pending and committed states.

No second model-selection state is kept. Host packages are used as runtime services; the bundle has no `dependencies`, only peer-free JS and a locale dictionary.

## Development and checks

```sh
node --check index.js
node --check client.js
node tests/slider.test.mjs
node scripts/check-package.mjs
```

The test file covers the advertised-level extraction (order/names/fallback), the default and pending effort selection, the full provider/model payload, models without reasoning metadata, the ordered OKLCH hue stops/equal spacing, the 0..1000 quantization and snapping, and the custom slider's pointer-coordinate clamp/travel geometry. It also guards against reintroducing a native range and against putting label/ARIA/accent/dataset/transition work back into `paintVisual`. The package check verifies the `dsh.bundle` + `dsh.client` manifest, exports, locale metadata and required display files. The real-session verification above additionally confirmed `low`, `high`, and `max` request headers.

Local installation for development:

```sh
dsh plugin --profile desktop add "$PWD"
```

or install the directory via the DSH Plugins panel. There are no install scripts and no native dependencies.

## Repository layout

| Path | Purpose |
|---|---|
| `package.json` | npm package metadata, DSH bundle/client manifest, `engines.dsh`, keywords |
| `cordis.patch.yml` | inserts the bundle's Host row (`inline-effort-slider`) |
| `index.js` | empty Host half (all behaviour is in the Client) |
| `client.js` | UI component, model-directory access, accessible slider |
| `locale/en.json`, `locale/zh.json` | Plugin Manager title/description metadata |
| `icon.svg` | original slider artwork |
| `tests/`, `scripts/` | unit test and manifest/package check |
| `PERF.md`, `perf/` | reproducible drag-profiling method, harness and raw before/after measurements |
| `screenshots.json`, `assets/` | marketplace screenshot declaration and real v1.2.0 usage screenshot |

## License

MIT. See [LICENSE](LICENSE).
