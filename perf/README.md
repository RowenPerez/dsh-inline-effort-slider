# Drag profiler (development only)

This folder is development tooling shipped for reproducibility; it is not loaded at
runtime. It exists so the numbers in [`../PERF.md`](../PERF.md) can be reproduced.

## What it measures

`measure-drag.mjs` drives the real plugin control in the real DSH Web composer with
Playwright. It holds the pointer down on the track's left end, sends 450 moves over
the track, and records:

- rAF frame intervals and long tasks;
- Chrome DevTools `Performance.getMetrics` deltas for the drag;
- `window.__DSHES_PERF__` counters from the plugin:
  `renders`, `rendersDuringDrag`, `pointerMoves`, `rafPaints`, `paints`, `transforms`,
  `selectCalls`, `commits`, `pointerdowns`, `pointerups`, `keydowns`, `accentUpdates`;
- the rendered value before/after release and any page errors.

`measure-threshold.mjs` is the boundary-aware profiler used for the v1.3.0 fix. It
first commits the lowest level with the keyboard Home key, then holds the pointer
down on the left and drags 450 moves to the right. It records the rAF timestamps in
their original order, a MutationObserver on the root's style/data attributes and the
value label text, the CSS transitions running on the root and label at those
mutations, long tasks, DevTools metrics, and the plugin counters before/after release.
The raw v1.2.0 and v1.3.0 boundary runs are
`results/v1.2.0-threshold-before.json` (three boundary mutation groups, five
transitions per group) and `results/v1.3.0-threshold-after.json` (zero boundary
mutations, zero transitions, zero layouts, one commit/select after release).

## Run it

1. Use DSH `0.3.0-rc.4` with a **non-Desktop** Web profile that has this plugin
   installed. Do not try to serve the `desktop` profile from a second process; it is
   owned by the Electron app. A separate profile such as `web` works.
2. Start that profile with `dsh --profile <name> --host 127.0.0.1 --port 0 --no-open`
   and copy the printed tokenized URL.
3. Make `playwright-core` available to Node (for example install it in a temporary
   directory and set `NODE_PATH`, or run the script from a directory where it is
   installed). The plugin intentionally has no dev/runtime dependencies.
4. Run:

   ```sh
   DSH_WEB_TOKEN_URL='http://127.0.0.1:<port>/?token=<token>' \
     node perf/measure-drag.mjs perf/results/my-run.json

   DSH_WEB_TOKEN_URL='http://127.0.0.1:<port>/?token=<token>' \
     node perf/measure-threshold.mjs perf/results/my-threshold-run.json
   ```

   On Windows PowerShell, set `$env:DSH_WEB_TOKEN_URL` and optionally
   `$env:DSH_BROWSER_EXE` (the default is Edge's `msedge.exe`).

The tokenized URL is a local credential; never commit it or paste it into reports.
The raw JSON contains only UI timings/counters and the displayed effort name, not
session content.

## Controls and caveats

- The composer must already show a model with at least two reasoning levels. The
  script waits for `.dshes-range` and does not select a model for you.
- The published v1.3.0 threshold run used a cloned full desktop profile (all current
  plugins) at DPR 1.5, viewport 1414×823. A minimal web profile with only this
  plugin is enough to reproduce the structural measurements; the full profile is
  closer to the Desktop environment.
- For a same-location control, insert a plain native range into the same tool-row
  container as the plugin and repeat the drag. The results in `results/` include that
  control.
- The harness measures engine work. It cannot establish how a drag feels on a
  particular display/CPU, and the user's desktop was not manually tested for the
  published measurement. A final frame is often inflated by the harness reading live
  DevTools data while the pointer is still down; inspect the frame array rather than
  treating that tail as a slider frame.
