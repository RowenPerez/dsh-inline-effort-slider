/**
 * dsh-inline-effort-slider — browser/Client half.
 *
 * A small, dependency-free native range control in the composer tool row.
 * It renders the exact reasoning efforts advertised by the current model in
 * DSH's official model catalog, and submits the complete ModelSelection
 * through the same per-session ModelDirectory used by the built-in model seat.
 * There is no second state store and no separate "Apply" step.
 */
window.__ModuleLoader__.load({
  id: 'dsh-inline-effort-slider',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React;

    const NS = 'inline-effort-slider';
    const SLOT = 'conversation.input.right';
    const ID = 'inline-effort-slider';
    const EMPTY = Object.freeze({ current: null, groups: [], failures: [], status: 'idle', pending: null, error: null });
    const RANGE_STEPS = 1000;
    const PERF_DEFAULTS = {
      scheme: 2,
      renders: 0,
      rendersDuringDrag: 0,
      pointerMoves: 0,
      rafPaints: 0,
      paints: 0,
      transforms: 0,
      selectCalls: 0,
      commits: 0,
      pointerdowns: 0,
      pointerups: 0,
      keydowns: 0,
      accentUpdates: 0,
    };
    const PERF = typeof window !== 'undefined'
      ? (window.__DSHES_PERF__ && window.__DSHES_PERF__.scheme === PERF_DEFAULTS.scheme
          ? window.__DSHES_PERF__
          : (window.__DSHES_PERF__ = { ...PERF_DEFAULTS }))
      : null;

    // A cool-to-warm perceptual (OKLCH) aurora. Lightness and chroma are kept
    // nearly constant while hue walks steadily from ice blue to rose pink, so
    // neighbouring reasoning levels never jump in brightness or hue abruptly.
    const EFFORT_PALETTE = Object.freeze([
      Object.freeze({ at: 0.00, l: 0.72, c: 0.140, h: 250 }),
      Object.freeze({ at: 0.25, l: 0.72, c: 0.155, h: 274 }),
      Object.freeze({ at: 0.50, l: 0.73, c: 0.170, h: 298 }),
      Object.freeze({ at: 0.75, l: 0.74, c: 0.180, h: 322 }),
      Object.freeze({ at: 1.00, l: 0.75, c: 0.165, h: 346 }),
    ]);

    const DICT = {
      en: {
        label: 'Thinking depth',
        aria: 'Reasoning effort: {name}. Drag or use the arrow keys to switch levels.',
        tip: 'Drag to switch reasoning effort. The new level applies to the next request. Available levels: {levels}',
        error: 'Could not change reasoning effort: {message}',
      },
      zh: {
        label: '思考深度',
        aria: '当前推理等级：{name}。拖动滑块或使用方向键切换档位。',
        tip: '拖动切换推理等级，新档位对下一次请求生效。可选档位：{levels}',
        error: '切换推理等级失败：{message}',
      },
    };

    const CSS = `
.dshes-root {
  --dshes-accent: oklch(0.72 0.14 250);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  max-width: 100%;
  min-width: 0;
  padding: 0 9px 0 10px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-color: color-mix(in oklab, var(--dshes-accent) 38%, var(--dsw-alias-border-l1));
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  user-select: none;
  flex: 0 1 auto;
  transition: border-color 140ms ease;
}
.dshes-root[data-dragging='true'] {
  cursor: grabbing;
}
.dshes-caption {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  letter-spacing: 0.02em;
}
.dshes-range {
  position: relative;
  flex: 0 0 auto;
  width: 82px;
  height: 18px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: grab;
  outline: none;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}
.dshes-root[data-dragging='true'] .dshes-range {
  cursor: grabbing;
}
.dshes-range:focus-visible {
  outline: 2px solid var(--dshes-accent);
  outline-offset: 2px;
  border-radius: 999px;
}
.dshes-range,
.dshes-range * {
  -webkit-user-drag: none;
}
.dshes-track {
  position: absolute;
  left: 0;
  right: 0;
  top: 7px;
  height: 4px;
  border-radius: 999px;
  background-color: var(--dsw-alias-border-l2);
  overflow: hidden;
  pointer-events: none;
}
.dshes-rail {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background-image: var(--dshes-rail);
  background-repeat: no-repeat;
  background-size: 100% 100%;
  pointer-events: none;
}
.dshes-cover {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--dsw-alias-border-l2);
  transform: translate3d(0, 0, 0);
  will-change: transform;
  pointer-events: none;
}
.dshes-thumb {
  position: absolute;
  left: 0;
  top: 2px;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border-radius: 50%;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-2);
  box-shadow:
    inset 0 0 0 2px var(--dsw-alias-bg-layer-1),
    inset 0 0 0 3px var(--dshes-accent),
    0 0 0 1px var(--dsw-alias-border-l2);
  transform: translate3d(0, 0, 0);
  will-change: transform;
  pointer-events: none;
}
.dshes-thumb-paint {
  position: absolute;
  left: 0;
  top: 0;
  width: 82px;
  height: 100%;
  background-image: var(--dshes-rail);
  background-repeat: no-repeat;
  background-size: 100% 100%;
  transform: translate3d(0, 0, 0);
  will-change: transform;
  pointer-events: none;
}
.dshes-value {
  min-width: 38px;
  text-align: right;
  color: var(--dsw-alias-label-primary);
  color: color-mix(in oklab, var(--dshes-accent) 70%, var(--dsw-alias-label-primary));
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  transition: color 140ms ease;
}
.dshes-bit {
  flex: none;
  font-size: 11px;
  line-height: 1;
  font-weight: 700;
}
.dshes-busy {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dshes-accent);
  opacity: 0.8;
  flex: none;
}
.dshes-error {
  color: var(--dsw-alias-state-error-primary);
  cursor: help;
}
.dshes-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 760px) {
  .dshes-root { gap: 5px; padding: 0 7px; }
  .dshes-caption { display: none; }
  .dshes-range { width: 66px; }
}
`;

    function clampUnit(value) {
      if (!Number.isFinite(value)) return 0;
      return Math.max(0, Math.min(1, value));
    }

    /**
     * Sample the OKLCH aurora at any continuous position t (0 = lowest level,
     * 1 = highest). The hue walks monotonically so adjacent reasoning levels
     * differ mainly by a small, predictable hue shift; lightness/chroma stay
     * close, which is what makes the transitions feel smooth rather than
     * striped or neon-broken.
     */
    function paletteAt(t) {
      const x = clampUnit(t);
      let left = EFFORT_PALETTE[0];
      let right = EFFORT_PALETTE[EFFORT_PALETTE.length - 1];
      for (let i = 0; i < EFFORT_PALETTE.length - 1; i += 1) {
        if (x <= EFFORT_PALETTE[i + 1].at) {
          left = EFFORT_PALETTE[i];
          right = EFFORT_PALETTE[i + 1];
          break;
        }
      }
      const span = right.at - left.at;
      const u = span > 0 ? (x - left.at) / span : 0;
      const l = left.l + (right.l - left.l) * u;
      const c = left.c + (right.c - left.c) * u;
      const hue = left.h + (right.h - left.h) * u;
      return {
        l,
        c,
        h: hue,
        css: `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${hue.toFixed(1)})`,
      };
    }

    /** Level colors and the full-width rail gradient for the currently advertised levels. */
    function effortPaletteFor(levels) {
      const count = Array.isArray(levels) ? levels.length : 0;
      if (count === 0) return { colors: [], rail: 'linear-gradient(90deg, currentColor, currentColor)' };
      if (count === 1) {
        const only = paletteAt(0.5).css;
        return { colors: [only], rail: `linear-gradient(90deg, ${only} 0%, ${only} 100%)` };
      }
      const colors = [];
      const stops = [];
      for (let i = 0; i < count; i += 1) {
        const color = paletteAt(i / (count - 1)).css;
        colors.push(color);
        stops.push(`${color} ${((i / (count - 1)) * 100).toFixed(2)}%`);
      }
      return { colors, rail: `linear-gradient(90deg, ${stops.join(', ')})` };
    }

    /** Quantize a continuous range value (0..RANGE_STEPS) to the nearest advertised level. */
    function nearestLevelIndex(value, count) {
      if (count <= 1) return 0;
      const f = clampUnit(Number(value) / RANGE_STEPS);
      return Math.max(0, Math.min(count - 1, Math.round(f * (count - 1))));
    }

    function rangeValueForLevel(index, count) {
      if (count <= 1) return 0;
      return Math.round(index * RANGE_STEPS / (count - 1));
    }

    /**
     * Map a pointer x coordinate to the continuous 0..RANGE_STEPS position.
     * The thumb travels inside the track by its diameter; anything outside the
     * track clamps, which is what makes drags past either end safe.
     */
    function rangeValueAtClientX(clientX, trackLeft, trackWidth, thumbDiameter = 14) {
      const travel = Math.max(0, trackWidth - thumbDiameter);
      if (travel <= 0) return 0;
      return clampUnit((Number(clientX) - trackLeft - thumbDiameter / 2) / travel) * RANGE_STEPS;
    }

    /** Locate the selected provider + model entry in a ModelDirectory snapshot. */
    function modelOf(state, selection) {
      if (!selection || !state) return null;
      const groups = Array.isArray(state.groups) ? state.groups : [];
      for (const group of groups) {
        if (!group || group.id !== selection.provider) continue;
        const models = Array.isArray(group.models) ? group.models : [];
        for (const model of models) {
          if (model && model.id === selection.model) return model;
        }
      }
      return null;
    }

    /** The selection whose levels the slider should show: an in-flight pick first. */
    function selectionOf(state) {
      return state ? (state.pending ?? state.current ?? null) : null;
    }

    /**
     * The levels are never hard-coded: they are exactly what the running Host
     * advertises for the selected model. Order and names come from the catalog.
     */
    function levelsOf(state) {
      const selection = selectionOf(state);
      const model = modelOf(state, selection);
      const advertised = model && model.reasoning && Array.isArray(model.reasoning.efforts)
        ? model.reasoning.efforts
        : [];
      const levels = [];
      for (const effort of advertised) {
        if (!effort || typeof effort.id !== 'string' || effort.id.length === 0) continue;
        levels.push({
          id: effort.id,
          name: typeof effort.name === 'string' && effort.name.length > 0 ? effort.name : effort.id,
        });
      }
      return levels;
    }

    /** Effective level id: explicit selection, else the model's advertised default. */
    function effectiveLevel(state, levels) {
      const selection = selectionOf(state);
      const model = modelOf(state, selection);
      if (selection && typeof selection.reasoningEffort === 'string' && selection.reasoningEffort.length > 0) {
        return selection.reasoningEffort;
      }
      if (model && model.reasoning && typeof model.reasoning.defaultEffort === 'string') {
        return model.reasoning.defaultEffort;
      }
      return levels.length > 0 ? levels[0].id : null;
    }

    function indexOfLevel(levels, id) {
      return levels.findIndex(level => level.id === id);
    }

    /** The full selection submitted to the official directory. */
    function selectionForEffort(current, effortId) {
      return { provider: current.provider, model: current.model, reasoningEffort: effortId };
    }

    function messageOf(error) {
      if (error && typeof error.message === 'string' && error.message.length > 0) return error.message;
      return String(error);
    }

    /**
     * Resolve the official per-session ModelDirectory lazily. directoryFor()
     * can throw while the session scope is still being attached; retry shortly
     * instead of letting a transient startup race hide the slider permanently.
     */
    function useModelDirectory(ctx, sessionId) {
      const resolve = useCallback(() => {
        try {
          const directory = ctx.modelDirectories.directoryFor(sessionId);
          return directory && directory.store && typeof directory.store.getSnapshot === 'function'
            ? directory
            : null;
        } catch {
          return null;
        }
      }, [ctx, sessionId]);

      const [directory, setDirectory] = useState(resolve);

      useEffect(() => {
        if (directory !== null) return undefined;
        let alive = true;
        let timer = null;
        const retry = () => {
          const fresh = resolve();
          if (!alive) return;
          if (fresh !== null) {
            setDirectory(fresh);
          } else {
            timer = setTimeout(retry, 500);
          }
        };
        timer = setTimeout(retry, 250);
        return () => {
          alive = false;
          if (timer !== null) clearTimeout(timer);
        };
      }, [directory, resolve]);

      const subscribe = useCallback((onStoreChange) => {
        if (directory === null) return () => {};
        return directory.store.subscribe(onStoreChange);
      }, [directory]);
      const getSnapshot = useCallback(() => {
        return directory === null ? EMPTY : directory.store.getSnapshot();
      }, [directory]);
      const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

      useEffect(() => {
        if (directory === null || typeof directory.load !== 'function') return undefined;
        if (state.status !== 'idle') return undefined;
        let live = true;
        try {
          Promise.resolve(directory.load()).catch(() => { /* store exposes the error */ });
        } catch {
          /* store exposes the error */
        }
        return () => { live = false; void live; };
      }, [directory, state.status]);

      // If a connection reset replaced the directory under the same session,
      // adopt the new instance on the next render instead of holding a dead one.
      useEffect(() => {
        if (directory === null) return undefined;
        const timer = setTimeout(() => {
          const fresh = resolve();
          if (fresh !== null && fresh !== directory) setDirectory(fresh);
        }, 1500);
        return () => clearTimeout(timer);
      }, [directory, resolve]);

      return [directory, state];
    }

    function InlineEffortSlider(props) {
      const { sessionId, t: translate, __ctx: ctx } = props;
      const t = typeof translate === 'function' ? translate : (key, values) => {
        const table = DICT.en;
        let text = table[key] ?? key;
        if (values) for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value));
        return text;
      };

      const [directory, state] = useModelDirectory(ctx, sessionId);
      const [localError, setLocalError] = useState(null);
      const requestSeq = useRef(0);
      const rootRef = useRef(null);
      const rangeRef = useRef(null);
      const coverRef = useRef(null);
      const thumbRef = useRef(null);
      const thumbPaintRef = useRef(null);
      const valueLabelRef = useRef(null);
      const geometryRef = useRef({ left: 0, width: 0, travel: 0 });
      const shownIndexRef = useRef(null);
      const levelsKeyRef = useRef(null);
      const draggingRef = useRef(false);
      const pointerIdRef = useRef(null);
      const latestRangeValueRef = useRef(0);
      const rafRef = useRef(null);
      const finishDragRef = useRef(null);
      if (PERF !== null) {
        PERF.renders += 1;
        if (draggingRef.current) PERF.rendersDuringDrag += 1;
      }

      const commit = useCallback((effortId) => {
        if (directory === null) return;
        let fresh;
        try {
          fresh = directory.store.getSnapshot();
        } catch {
          return;
        }
        const current = fresh && fresh.current;
        if (!current || typeof current.provider !== 'string' || typeof current.model !== 'string') return;
        const pending = fresh.pending ?? null;
        const committedId = current.reasoningEffort
          ?? (modelOf(fresh, current)?.reasoning?.defaultEffort ?? null);
        if (pending ? pending.reasoningEffort === effortId : committedId === effortId) return;
        const seq = ++requestSeq.current;
        if (PERF !== null) PERF.selectCalls += 1;
        setLocalError(null);
        let result;
        try {
          result = directory.select(selectionForEffort(current, effortId));
        } catch (error) {
          if (seq === requestSeq.current) setLocalError(messageOf(error));
          return;
        }
        Promise.resolve(result).then((outcome) => {
          if (seq !== requestSeq.current) return;
          if (outcome && outcome.ok === false) {
            setLocalError(outcome.error ? messageOf(outcome.error) : 'unknown error');
          }
        }, (error) => {
          if (seq === requestSeq.current) setLocalError(messageOf(error));
        });
      }, [directory]);

      const levels = levelsOf(state);
      const levelsKey = levels.map(level => `${level.id}\u0000${level.name}`).join('\u0001');
      const palette = useMemo(() => effortPaletteFor(levels), [levelsKey]);
      const activeId = effectiveLevel(state, levels);
      let index = indexOfLevel(levels, activeId);
      if (index < 0) index = 0;
      const level = levels[index] ?? null;
      const busy = state.status === 'selecting' || (state.pending !== null && state.pending !== undefined);
      const errorText = localError ?? (state.error ? String(state.error) : null);
      const listNames = levels.map(item => item.name).join(' / ');
      const paintThumbWidth = 14;

      function measureGeometry() {
        const range = rangeRef.current;
        if (range === null) return;
        const rect = range.getBoundingClientRect();
        geometryRef.current = {
          left: rect.left,
          width: rect.width,
          travel: Math.max(0, rect.width - paintThumbWidth),
        };
        if (thumbPaintRef.current !== null) thumbPaintRef.current.style.width = `${rect.width}px`;
      }

      function rawValueAt(clientX) {
        const geometry = geometryRef.current;
        return rangeValueAtClientX(clientX, geometry.left, geometry.width, paintThumbWidth);
      }

      /**
       * Move the custom slider without touching the layout tree. The rail and
       * the color inside the thumb are both the same static, full-width OKLCH
       * gradient; a covering rect and the thumb's gradient slice only receive
       * transform updates. React state and the model store are untouched here.
       */
      function paintVisual(rawValue) {
        const root = rootRef.current;
        const range = rangeRef.current;
        const count = levels.length;
        if (root === null || range === null || count < 2) return;
        if (PERF !== null) PERF.paints += 1;
        const value = Math.max(0, Math.min(RANGE_STEPS, Number(rawValue) || 0));
        const fraction = clampUnit(value / RANGE_STEPS);
        const near = nearestLevelIndex(value, count);
        const thumbPosition = fraction * geometryRef.current.travel;

        if (coverRef.current !== null) {
          coverRef.current.style.transform = `translate3d(${(paintThumbWidth / 2 + thumbPosition).toFixed(2)}px, 0, 0)`;
          if (PERF !== null) PERF.transforms += 1;
        }
        if (thumbRef.current !== null) {
          thumbRef.current.style.transform = `translate3d(${thumbPosition.toFixed(2)}px, 0, 0)`;
          if (PERF !== null) PERF.transforms += 1;
        }
        if (thumbPaintRef.current !== null) {
          thumbPaintRef.current.style.transform = `translate3d(${(-thumbPosition).toFixed(2)}px, 0, 0)`;
          if (PERF !== null) PERF.transforms += 1;
        }

        if (shownIndexRef.current !== near) {
          shownIndexRef.current = near;
          if (valueLabelRef.current !== null) valueLabelRef.current.textContent = levels[near].name;
          range.setAttribute('aria-valuetext', levels[near].name);
          range.setAttribute('aria-valuenow', String(near));
          root.style.setProperty('--dshes-accent', palette.colors[near] ?? paletteAt(near / (count - 1)).css);
          if (PERF !== null) PERF.accentUpdates += 1;
          root.dataset.effortId = levels[near].id;
          root.dataset.effortIndex = String(near);
        }
      }

      function snapAndCommit(rawValue) {
        if (levels.length < 2) return;
        const near = nearestLevelIndex(rawValue, levels.length);
        const target = rangeValueForLevel(near, levels.length);
        latestRangeValueRef.current = target;
        if (PERF !== null) PERF.commits += 1;
        paintVisual(target);
        commit(levels[near].id);
      }

      function finishDrag() {
        if (!draggingRef.current) return;
        if (PERF !== null) PERF.pointerups += 1;
        draggingRef.current = false;
        if (rootRef.current !== null) rootRef.current.removeAttribute('data-dragging');
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        const pointerId = pointerIdRef.current;
        pointerIdRef.current = null;
        const range = rangeRef.current;
        if (range !== null && pointerId !== null) {
          try {
            if (range.hasPointerCapture(pointerId)) range.releasePointerCapture(pointerId);
          } catch {
            /* pointer capture already released */
          }
        }
        snapAndCommit(latestRangeValueRef.current);
      }
      finishDragRef.current = finishDrag;

      // Global fallback for a lost pointer capture or a browser without capture:
      // still finish the drag exactly once when the button is released anywhere.
      // The pointer may already be outside the 82px track, so use its final x.
      useEffect(() => {
        const onPointerUp = (event) => {
          if (!draggingRef.current) return;
          if (typeof event.clientX === 'number') {
            const geometry = geometryRef.current;
            latestRangeValueRef.current = rangeValueAtClientX(
              event.clientX, geometry.left, geometry.width, paintThumbWidth,
            );
          }
          if (typeof finishDragRef.current === 'function') finishDragRef.current();
        };
        const onPointerCancel = () => {
          if (!draggingRef.current) return;
          if (typeof finishDragRef.current === 'function') finishDragRef.current();
        };
        window.addEventListener('pointerup', onPointerUp, true);
        window.addEventListener('pointercancel', onPointerCancel, true);
        return () => {
          window.removeEventListener('pointerup', onPointerUp, true);
          window.removeEventListener('pointercancel', onPointerCancel, true);
        };
      }, []);

      useEffect(() => () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      }, []);

      // Native pointermove avoids React's synthetic-event dispatch on the
      // hottest path. Events are coalesced into one animation-frame paint.
      useEffect(() => {
        const range = rangeRef.current;
        if (range === null) return undefined;
        const onPointerMove = (event) => {
          if (!draggingRef.current || event.pointerId !== pointerIdRef.current) return;
          const raw = rawValueAt(event.clientX);
          latestRangeValueRef.current = raw;
          if (event.pointerType === 'mouse' && event.buttons === 0) {
            if (typeof finishDragRef.current === 'function') finishDragRef.current();
            return;
          }
          if (PERF !== null) PERF.pointerMoves += 1;
          if (rafRef.current === null) {
            rafRef.current = requestAnimationFrame(() => {
              rafRef.current = null;
              if (PERF !== null) PERF.rafPaints += 1;
              if (draggingRef.current) paintVisual(latestRangeValueRef.current);
            });
          }
        };
        const onLostPointerCapture = (event) => {
          if (event.pointerId === pointerIdRef.current && typeof finishDragRef.current === 'function') {
            finishDragRef.current();
          }
        };
        range.addEventListener('pointermove', onPointerMove, { passive: true });
        range.addEventListener('lostpointercapture', onLostPointerCapture);
        return () => {
          range.removeEventListener('pointermove', onPointerMove);
          range.removeEventListener('lostpointercapture', onLostPointerCapture);
        };
      }, [levelsKey, directory]);

      // Width changes only matter for the thumb's gradient sample and the
      // pointer mapping. Never observe or write layout during pointer moves.
      useEffect(() => {
        const range = rangeRef.current;
        if (range === null || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(() => {
          if (draggingRef.current) return;
          measureGeometry();
          paintVisual(latestRangeValueRef.current);
        });
        observer.observe(range);
        return () => observer.disconnect();
      }, [levelsKey]);

      // Re-sync after a commit, external model change, rejection, or rollback.
      useLayoutEffect(() => {
        if (levelsKeyRef.current !== levelsKey) {
          levelsKeyRef.current = levelsKey;
          shownIndexRef.current = null;
        }
        if (draggingRef.current || levels.length < 2) return;
        measureGeometry();
        const target = rangeValueForLevel(index, levels.length);
        latestRangeValueRef.current = target;
        paintVisual(target);
      });

      if (levels.length < 2) return null;

      return h(React.Fragment, null,
        h('style', { 'data-dsh-inline-effort-slider-style': '' }, CSS),
        h('div', {
          ref: rootRef,
          className: 'dshes-root',
          'data-dsh-inline-effort-slider': '',
          'data-effort-count': levels.length,
          'data-busy': busy ? 'true' : 'false',
          title: errorText ? t('error', { message: errorText }) : t('tip', { levels: listNames }),
          style: {
            '--dshes-rail': palette.rail,
          },
        },
        h('span', { className: 'dshes-caption', 'aria-hidden': 'true' }, t('label')),
        h('div', {
          ref: rangeRef,
          className: 'dshes-range',
          role: 'slider',
          tabIndex: 0,
          'aria-label': t('label'),
          'aria-valuemin': 0,
          'aria-valuemax': levels.length - 1,
          'aria-orientation': 'horizontal',
          'aria-busy': busy ? 'true' : 'false',
          'aria-invalid': errorText ? 'true' : undefined,
          onPointerDown: (event) => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            event.preventDefault();
            const range = event.currentTarget;
            try {
              range.focus({ preventScroll: true });
            } catch {
              range.focus();
            }
            draggingRef.current = true;
            pointerIdRef.current = event.pointerId;
            if (PERF !== null) PERF.pointerdowns += 1;
            const rect = range.getBoundingClientRect();
            geometryRef.current = {
              left: rect.left,
              width: rect.width,
              travel: Math.max(0, rect.width - paintThumbWidth),
            };
            if (thumbPaintRef.current !== null) thumbPaintRef.current.style.width = `${rect.width}px`;
            if (rootRef.current !== null) rootRef.current.dataset.dragging = 'true';
            try {
              range.setPointerCapture(event.pointerId);
            } catch {
              /* global pointer-up fallback still completes the drag */
            }
            const raw = rawValueAt(event.clientX);
            latestRangeValueRef.current = raw;
            paintVisual(raw);
          },
          onKeyDown: (event) => {
            if (PERF !== null) PERF.keydowns += 1;
            const count = levels.length;
            const base = nearestLevelIndex(latestRangeValueRef.current, count);
            let targetIndex = null;
            if (event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'PageUp') {
              targetIndex = Math.min(count - 1, base + 1);
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown' || event.key === 'PageDown') {
              targetIndex = Math.max(0, base - 1);
            } else if (event.key === 'Home') {
              targetIndex = 0;
            } else if (event.key === 'End') {
              targetIndex = count - 1;
            }
            if (targetIndex === null) return;
            event.preventDefault();
            snapAndCommit(rangeValueForLevel(targetIndex, count));
          },
          onDragStart: (event) => event.preventDefault(),
        },
        h('div', { className: 'dshes-track', 'aria-hidden': 'true' },
          h('div', { className: 'dshes-rail' }),
          h('div', { ref: coverRef, className: 'dshes-cover' })),
        h('div', { ref: thumbRef, className: 'dshes-thumb' },
          h('div', { ref: thumbPaintRef, className: 'dshes-thumb-paint' }))),
        h('span', { ref: valueLabelRef, className: 'dshes-value', 'data-dshes-value': '', 'aria-live': 'polite' }, level.name),
        busy ? h('span', { className: 'dshes-bit dshes-busy', 'aria-hidden': 'true' }) : null,
        errorText ? h('span', { className: 'dshes-bit dshes-error', role: 'img', 'aria-label': errorText, title: errorText }, '!') : null,
        errorText ? h('span', { className: 'dshes-sr', role: 'status', 'aria-live': 'assertive' }, t('error', { message: errorText })) : null),
      );
    }

    const inject = ['slots', 'locale', 'sessions', 'modelDirectories', 'remote', 'remote.session'];

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-inline-effort-slider: dictionaries');
      const t = ctx.locale.bind(NS);
      const SlotComponent = (props) => h(InlineEffortSlider, { ...props, __ctx: ctx, t: props.t ?? t });
      ctx.slots.inject(SLOT, () => ctx.slots.register({
        name: SLOT,
        id: ID,
        order: 40,
        label: () => t('label'),
        locale: NS,
      }, SlotComponent));
    }

    return {
      name: 'dsh-inline-effort-slider',
      inject,
      apply,
      __internals: {
        DICT,
        EFFORT_PALETTE,
        modelOf,
        levelsOf,
        effectiveLevel,
        selectionForEffort,
        paletteAt,
        effortPaletteFor,
        nearestLevelIndex,
        rangeValueForLevel,
        rangeValueAtClientX,
        InlineEffortSlider,
      },
    };
  },
});
