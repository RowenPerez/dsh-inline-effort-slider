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
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;

    const NS = 'inline-effort-slider';
    const SLOT = 'conversation.input.right';
    const ID = 'inline-effort-slider';
    const EMPTY = Object.freeze({ current: null, groups: [], failures: [], status: 'idle', pending: null, error: null });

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
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  max-width: 100%;
  min-width: 0;
  padding: 0 9px 0 10px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  user-select: none;
  flex: 0 1 auto;
}
.dshes-caption {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  letter-spacing: 0.02em;
}
.dshes-range {
  -webkit-appearance: none;
  appearance: none;
  width: 82px;
  height: 18px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  accent-color: var(--dsw-alias-brand-primary);
  touch-action: pan-y;
}
.dshes-range:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
  border-radius: 999px;
}
.dshes-range::-webkit-slider-runnable-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--dsw-alias-brand-primary) 0,
    var(--dsw-alias-brand-primary) var(--dshes-progress, 0%),
    var(--dsw-alias-border-l2) var(--dshes-progress, 0%),
    var(--dsw-alias-border-l2) 100%
  );
}
.dshes-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5px;
  box-sizing: border-box;
  border: 2px solid var(--dsw-alias-bg-layer-1);
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l2);
  cursor: grab;
}
.dshes-range:active::-webkit-slider-thumb { cursor: grabbing; }
.dshes-range::-moz-range-track {
  height: 4px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l2);
}
.dshes-range::-moz-range-progress {
  height: 4px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
}
.dshes-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid var(--dsw-alias-bg-layer-1);
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l2);
}
.dshes-value {
  min-width: 38px;
  text-align: right;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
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
  background: var(--dsw-alias-brand-primary);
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
      if (levels.length < 2) return null;

      const activeId = effectiveLevel(state, levels);
      let index = indexOfLevel(levels, activeId);
      if (index < 0) index = 0;
      const level = levels[index];
      const progress = levels.length > 1 ? `${(index / (levels.length - 1)) * 100}%` : '0%';
      const busy = state.status === 'selecting' || (state.pending !== null && state.pending !== undefined);
      const errorText = localError ?? (state.error ? String(state.error) : null);
      const listNames = levels.map(item => item.name).join(' / ');

      return h(React.Fragment, null,
        h('style', { 'data-dsh-inline-effort-slider-style': '' }, CSS),
        h('div', {
          className: 'dshes-root',
          'data-dsh-inline-effort-slider': '',
          'data-effort-id': level.id,
          'data-effort-index': index,
          'data-effort-count': levels.length,
          'data-busy': busy ? 'true' : 'false',
          title: errorText ? t('error', { message: errorText }) : t('tip', { levels: listNames }),
        },
        h('span', { className: 'dshes-caption', 'aria-hidden': 'true' }, t('label')),
        h('input', {
          className: 'dshes-range',
          type: 'range',
          min: 0,
          max: levels.length - 1,
          step: 1,
          value: index,
          'aria-label': t('label'),
          'aria-valuetext': level.name,
          'aria-busy': busy ? 'true' : 'false',
          'aria-invalid': errorText ? 'true' : undefined,
          style: { '--dshes-progress': progress },
          onChange: (event) => {
            const next = levels[Number(event.currentTarget.value)];
            if (!next) return;
            commit(next.id);
          },
        }),
        h('span', { className: 'dshes-value', 'data-dshes-value': '', 'aria-live': 'polite' }, level.name),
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
        modelOf,
        levelsOf,
        effectiveLevel,
        selectionForEffort,
        InlineEffortSlider,
      },
    };
  },
});
