import { AT_ONCE, LIMITS, SHARE, type Engine, type EngineEars, type EngineEnd, type EngineScript } from '@/data/mods/engine/engine';
import type { FromWorker, ToWorker } from '@/data/mods/engine/worker';

/**
 * An engine where WebAssembly runs as it is. It keeps the promises of the one on a
 * phone (modules/zwo-engine/cpp/engine.hpp): the same limits, the same words at the end.
 *
 * `open` makes the worker. The Studio, the browser version of the app and the tests
 * each have their own way.
 */
export type WorkerLike = {
  postMessage: (m: ToWorker) => void;
  terminate: () => void;
  onmessage: ((e: { data: FromWorker }) => void) | null;
  onerror?: unknown;
};

const NONE = new ArrayBuffer(0);

export function webEngine(open: () => WorkerLike, engine: Promise<WebAssembly.Module>, script: EngineScript, ears: EngineEars, now: () => number = () => performance.now()): Engine {
  const worker = open();
  const waiting: ToWorker[] = [];
  const frames = new Map<number, (b: ArrayBuffer) => void>();
  let turn: { from: number; most: number } | null = null;
  let watch: ReturnType<typeof setTimeout> | undefined;
  let alarm: ReturnType<typeof setTimeout> | undefined;
  let ready = false;
  let over = false;
  let held = 0;
  let busy = 0;
  let allowance = AT_ONCE;
  let counted = now();
  let n = 0;

  const end = (why: EngineEnd, detail = '') => {
    if (over) return;
    over = true;
    clearTimeout(watch);
    clearTimeout(alarm);
    worker.onmessage = null;
    worker.terminate();
    held = 0;
    for (const done of frames.values()) done(NONE);
    frames.clear();
    ears.ended(why, detail);
  };
  const next = () => {
    if (over || turn || !ready) return;
    const m = waiting.shift();
    if (!m) return;
    const most = m.do === 'load' ? LIMITS.load : m.do === 'frame' ? LIMITS.frame : LIMITS.event;
    turn = { from: now(), most };
    // A worker takes a moment to begin, and a page that is busy hears late: neither is the script's doing.
    watch = setTimeout(() => end('time', String(most)), most + (m.do === 'load' ? 1500 : 250));
    worker.postMessage(m);
  };
  const put = (m: ToWorker) => {
    if (over) return;
    waiting.push(m);
    next();
  };
  worker.onmessage = ({ data: m }) => {
    if ('say' in m) return ears.say(m.say);
    if ('failed' in m) return ears.failed(m.failed);
    if ('over' in m) return end(m.over, m.detail);
    if ('later' in m) {
      clearTimeout(alarm);
      if (m.later >= 0) alarm = setTimeout(() => put({ do: 'wake' }), Math.max(1, Math.min(m.later, 864e5)));
      return;
    }
    clearTimeout(watch);
    const at = now();
    const took = turn ? at - turn.from : 0;
    const since = Math.max(1, at - counted);
    counted = at;
    allowance = Math.min(AT_ONCE, allowance + since * SHARE) - took;
    const keep = Math.exp(-since / 1000);
    busy = busy * keep + Math.min(1, took / since) * (1 - keep);
    held = m.held;
    turn = null;
    if (m.id !== undefined) {
      frames.get(m.id)?.(m.drawn ?? NONE);
      frames.delete(m.id);
    }
    if (allowance <= 0) return end('time', 'busy');
    next();
  };
  engine.then(
    (it) => {
      // Before whatever it was told meanwhile.
      waiting.unshift({ do: 'load', engine: it, ...script });
      ready = true;
      next();
    },
    () => end('broken'),
  );
  return {
    tell: (text) => put({ do: 'tell', text }),
    frame: (view, time) =>
      new Promise((done) => {
        if (over) return done(NONE);
        const id = ++n;
        frames.set(id, done);
        put({ do: 'frame', view, time, id });
      }),
    stop: () => end('stopped'),
    held: () => held,
    busy: () => busy,
  };
}
