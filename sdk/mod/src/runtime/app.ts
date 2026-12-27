/**
 * The line between a mod and the app, from the side of the mod. It is JSON in
 * both ways (docs/tech/creators.md, 7.2). What is said in one turn goes in one
 * piece, at the end of it.
 */
type App = {
  say(text: string): void;
  later(ms: number): void;
  now(): number;
  module(name: string, exports: object): void;
  /** How the engine reaches the runtime. `over` is called after every turn, until it says that there was nothing left. */
  ends(hear: (text: string) => void, draw: (view: number, time: number) => Float32Array | null, wake: () => void, over: () => boolean): void;
};

/** What the engine put there for the runtime, and only for it: a script that comes after does not find it. */
export const app: App = (globalThis as unknown as { __app: App }).__app;
delete (globalThis as { __app?: App }).__app;

export type ToApp =
  /** The script was read to its end, and what it offers was said before this. */
  | { t: 'ready' }
  | { t: 'has'; what: string; id: string; info: object | null }
  | { t: 'draw'; view: number; ops: unknown[][] }
  | { t: 'broken'; view: number; message: string }
  | { t: 'call'; id: number; name: string; args: unknown[] }
  | { t: 'do'; name: string; args: unknown[] }
  | { t: 'words'; list: [number, string][] }
  | { t: 'log'; level: Level; text: string };

export type Level = 'log' | 'info' | 'warn' | 'error';

let batch: ToApp[] = [];
export function say(m: ToApp): void {
  batch.push(m);
}

/** What is to be done before the turn ends: draw what changed, and then send it all. */
const closing: (() => void)[] = [];
export const atTheEnd = (f: () => void): void => void closing.push(f);

/** The app hears up to 256 KB at a time, so what has a lot in it goes in more than one piece. */
const PIECE = 160 * 1024;
/** Of the text of one message. Written inside another text it may take twice the room. */
const PART = 80 * 1024;
let parted = 0;
export function endTurn(): boolean {
  for (const f of closing) f();
  if (!batch.length) return false;
  const all = batch;
  batch = [];
  let piece: string[] = [];
  let size = 0;
  const send = () => {
    if (piece.length) app.say(`[${piece.join(',')}]`);
    piece = [];
    size = 0;
  };
  const put = (m: ToApp) => {
    const text = JSON.stringify(m);
    if (text.length > PIECE && m.t === 'draw' && m.ops.length > 1) {
      const half = m.ops.length >> 1;
      put({ ...m, ops: m.ops.slice(0, half) });
      return put({ ...m, ops: m.ops.slice(half) });
    }
    if (text.length > PIECE) {
      send();
      const id = ++parted;
      for (let at = 0; at < text.length; at += PART) app.say(JSON.stringify([{ t: 'part', id, text: text.slice(at, at + PART), last: at + PART >= text.length }]));
      return;
    }
    if (size + text.length > PIECE) send();
    piece.push(text);
    size += text.length;
  };
  all.forEach(put);
  send();
  return true;
}

let n = 0;
const waiting = new Map<number, { done: (v: unknown) => void; failed: (e: Error) => void }>();

/** Asks the app for something that has an answer. */
export function ask<T>(name: string, ...args: unknown[]): Promise<T> {
  const id = ++n;
  say({ t: 'call', id, name, args });
  return new Promise<T>((done, failed) => waiting.set(id, { done: done as (v: unknown) => void, failed }));
}

/** Asks for something that has none. */
export const tell = (name: string, ...args: unknown[]): void => say({ t: 'do', name, args });

/**
 * What the app said no to. `code` says why: `denied` (the person, or a permission
 * that is not in the manifest), `limit` (too much, too often), `offline`, `unavailable`.
 */
export class ZwoError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ZwoError';
  }
}

export function answered(id: number, value: unknown, error?: { code: string; message: string }): void {
  const it = waiting.get(id);
  if (!it) return;
  waiting.delete(id);
  if (error) it.failed(new ZwoError(error.code, error.message));
  else it.done(value);
}

const WORDS_MOST = 4000;
/** Anything, as somebody who reads a console wants to see it. */
export function shown(value: unknown, depth = 0, seen: unknown[] = []): string {
  if (typeof value === 'string') return depth ? JSON.stringify(value) : value;
  if (typeof value === 'function') return `[function ${value.name || 'without a name'}]`;
  if (typeof value !== 'object' || value === null) return typeof value === 'bigint' ? `${value}n` : String(value);
  if (value instanceof Error) return `${value.name}: ${value.message}${value.stack ? `\n${value.stack.trimEnd()}` : ''}`;
  if (seen.includes(value)) return '[again]';
  if (depth > 3) return Array.isArray(value) ? '[…]' : '{…}';
  const inside = [...seen, value];
  if (Array.isArray(value)) {
    const some = value.slice(0, 50).map((v) => shown(v, depth + 1, inside));
    return `[${some.join(', ')}${value.length > 50 ? `, … ${value.length - 50} more` : ''}]`;
  }
  if (value instanceof Map) return `Map ${shown(Object.fromEntries(value), depth, seen)}`;
  if (value instanceof Set) return `Set ${shown([...value], depth, seen)}`;
  const keys = Object.keys(value);
  const some = keys.slice(0, 50).map((k) => `${k}: ${shown((value as Record<string, unknown>)[k], depth + 1, inside)}`);
  return `{ ${some.join(', ')}${keys.length > 50 ? ', …' : ''} }`;
}

export function log(level: Level, ...what: unknown[]): void {
  let text: string;
  try {
    text = what.map((w) => shown(w)).join(' ');
  } catch {
    text = 'Something that cannot be shown.';
  }
  say({ t: 'log', level, text: text.length > WORDS_MOST ? `${text.slice(0, WORDS_MOST)}…` : text });
}

/** Runs something of the creator's. If it throws, the console says so and everything else goes on. */
export function safely<T>(f: () => T, otherwise?: T): T | undefined {
  try {
    const got = f();
    if (got instanceof Promise) got.catch((e: unknown) => log('error', e));
    return got;
  } catch (e) {
    log('error', e);
    return otherwise;
  }
}
