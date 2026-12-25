import { app, safely } from './app';

/** `setTimeout` and the others: the engine is woken for the first of them, and only for that. */
type Timer = { id: number; at: number; every: number | null; f: () => void };

let timers: Timer[] = [];
let n = 0;
let planned = Infinity;

function plan(): void {
  let first = Infinity;
  for (const t of timers) if (t.at < first) first = t.at;
  if (first === planned) return;
  planned = first;
  app.later(first === Infinity ? -1 : Math.max(0, first - app.now()));
}

function add(f: unknown, ms: unknown, repeats: boolean, args: unknown[]): number {
  if (typeof f !== 'function') throw new TypeError('A timer needs a function.');
  const wait = Math.max(repeats ? 4 : 0, Number(ms) || 0);
  if (timers.length >= 1000) throw new RangeError('There are 1,000 timers waiting. Clear the ones you do not need.');
  timers.push({ id: ++n, at: app.now() + wait, every: repeats ? wait : null, f: () => (f as (...a: unknown[]) => void)(...args) });
  plan();
  return n;
}
const drop = (id: unknown): void => {
  timers = timers.filter((t) => t.id !== id);
  plan();
};

export function ring(): void {
  planned = Infinity;
  const now = app.now();
  const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at || a.id - b.id);
  for (const t of due) {
    // One of the others may have cleared it.
    if (!timers.includes(t)) continue;
    if (t.every === null) timers = timers.filter((o) => o !== t);
    else t.at = Math.max(now, t.at) + t.every;
    safely(t.f);
  }
  plan();
}

export function putTimers(on: Record<string, unknown>): void {
  on.setTimeout = (f: unknown, ms?: unknown, ...args: unknown[]) => add(f, ms, false, args);
  on.setInterval = (f: unknown, ms?: unknown, ...args: unknown[]) => add(f, ms, true, args);
  on.clearTimeout = drop;
  on.clearInterval = drop;
  // Of a mod's own drawing, a Canvas says when. This is for code that comes from somewhere else.
  on.requestAnimationFrame = (f: unknown) => add(() => (f as (t: number) => void)(app.now()), 16, false, []);
  on.cancelAnimationFrame = drop;
}
