# Inline effort slider for DeepSeek Harness

English | [中文](README.zh.md)

A small reasoning-effort slider that lives **inside the DeepSeek Harness composer tool row**. The thumb follows the pointer continuously, shifting through a cool-to-warm palette as it moves; release to snap to the nearest advertised level. No model-menu click, no confirmation dialog, no Apply button.

![The v1.1.0 slider in the DSH composer at Max, with its blue-to-rose gradient rail and tinted thumb](assets/screenshot-1.png)

The screenshot is from the real DSH Desktop window after v1.1.0 was hot-reloaded into the installed plugin.

### Verified behavior (selection path, unchanged since v1.0.0)

On the test machine (DSH `0.3.0-rc.4`, DeepSeek account route) the installed UI showed the slider inside the composer at `High`. The live session log then recorded actual request headers using **`reasoningEffort: "low"`**, **`"high"`**, and **`"max"`** after slider changes — the highest stop was reached by moving the slider, and the setting was restored to `High` afterwards. The slot registry confirmed the occupant `dsh-inline-effort-slider:inline-effort-slider` was `active: true`. This verifies that the value is not merely drawn: the official session selection and the next model request use the chosen level.

### v1.1.0 — smoother drag and gradient colors

**Root cause of the stutter.** v1.0.0 submitted `directory.select()` on every detent crossing while the native range was a controlled input. A pointer move synchronously set the model store's `pending` state, notified `useSyncExternalStore`, and re-rendered the whole control (style element, catalog scan, palette, range value); it also started a Host selection RPC. A quick drag stacked pending updates, RPC round-trips and React commits, so the controlled thumb could lag behind the pointer. The four-stop `step=1` range also moved in discrete jumps instead of following the pointer.

**Fix.** The range is now an uncontrolled, continuous 0..1000 native control. During a drag, `onChange` only stores the latest value and schedules one `requestAnimationFrame`; that frame updates CSS custom properties, the label and the ARIA value through refs. There is no React state write, no `directory.select()` call and no rerender per pointer move. On pointer-up the value snaps to the nearest advertised level and calls the unchanged official selection payload once. Arrow keys / Home / End snap by one level and commit once per key. One global pointer-up listener plus a `dragging` ref makes release idempotent and lets drags that leave the 82 px track finish cleanly.

**Gradient scheme.** Each level position is sampled from an OKLCH aurora: hue 250° (ice blue) → 274° → 298° (violet) → 322° → 346° (rose), while lightness stays 0.72–0.75 and chroma 0.14–0.18. Hue therefore walks monotonically and evenly with no brightness jump. The thumb, border, value label and filled rail use the continuously interpolated accent; the unfilled rail stays theme-neutral.

## What it does

- **Inline, in flow:** adds one compact control to the composer's right-hand tool row. It sits before the prompt-enhance button and never overlays the editor, model trigger, microphone or send button. When the row gets tight, the host's own responsive model trigger can collapse to its icon while the slider stays readable; on narrow viewports the caption is hidden and the range narrows.
- **Continuous drag, one commit on release:** the thumb, progress rail, accent color and nearest-level caption update in animation frames while the pointer moves; releasing snaps to the nearest real level and submits one selection. There is no extra click or menu visit.
- **Shows the live level:** the current effort name from DSH's own model catalog is printed beside the track (for example `High`). While the selection is being saved, a small accent dot and `data-busy="true"` mark the pending state.
- **Uses only the model's real levels:** the plugin never hard-codes `low` / `medium` / `high` / `max`. It reads the current entry's `reasoning.efforts` from DSH's official model directory, in the exact order and with the exact names supplied by the host. Models without adjustable reasoning efforts show no control.
- **Same selection path as the built-in menu:** the full `{ provider, model, reasoningEffort }` selection is submitted through the per-session official `ModelDirectory.select()`. That is the same state the native model menu reads and the same path that persists the selection for future requests. The provider and model are left unchanged.
- **Next request uses it:** the choice is written to the current session and applies at the next prompt-assembly boundary. A step that is already running keeps the effort it started with, by DSH's normal semantics.
- **Keyboard accessible:** the native range responds to Left/Right/Up/Down/Home/End. Its accessible value text is the official effort name. When the model changes, the control follows the new model's advertised levels automatically.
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
dsh plugin --profile desktop add https://github.com/RowenPerez/dsh-inline-effort-slider/releases/download/v1.1.0/dsh-inline-effort-slider-1.1.0.tgz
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

The test file covers the advertised-level extraction (order/names/fallback), the default and pending effort selection, the full provider/model payload, models without reasoning metadata, the ordered OKLCH hue stops/equal spacing, and the 0..1000 range quantization and snapping. The package check verifies the `dsh.bundle` + `dsh.client` manifest, exports, locale metadata and required display files. The real-session verification above additionally confirmed `low`, `high`, and `max` request headers.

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
| `screenshots.json`, `assets/` | marketplace screenshot declaration and real v1.1.0 usage screenshot |

## License

MIT. See [LICENSE](LICENSE).
