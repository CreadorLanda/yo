import { log, tell } from './app';
import { here, listen as listenHere } from './here';
import { drawing, useOutside } from './tree';

/** Who did something with what a chat shares, and when. Each action is given it. */
export type By = {
  /**
   * Who did it. The same on every phone. Their name is not here, because not every phone knows it: give it to the
   * action (`votes.add(chat.me.name)`), or look for the id in `chat.members` when you draw.
   */
  id: string;
  /** When, in milliseconds. The same on every phone. */
  at: number;
  /** From 0 to 1, the same on every phone, and nobody can know it before. Use it instead of `Math.random`. */
  random(): number;
};
type Action<S> = (state: S, by: By, ...args: never[]) => void;
type Args<F> = F extends (state: never, by: never, ...args: infer A) => unknown ? A : never;
/**
 * Something that a whole chat shares: votes, a list, the pieces on a board. It
 * begins the same for everybody, and changes only through actions. Each action goes
 * sealed to everybody, the server says in which order, and every phone does the same
 * ones in the same order. So they all have the same thing, and nobody keeps it for
 * them.
 */
export type Shared<S, D> = { readonly [K in keyof D]: (...args: Args<D[K]>) => void } & {
  /** What it is now, in the chat that is open. */
  readonly state: S;
  /** The same in a component, which is drawn again when it changes. */
  use(): S;
};

/** An action as it travels: which, with what, and a word of its own to be recognised when it comes back. */
export type Entry = { n: string; a: string; x: unknown[]; k: string };
export type Placed = Entry & { seq: number; at: number; by: string };

type Kind = { start: unknown; do: Record<string, Action<unknown>> };
const kinds = new Map<string, Kind>();
type Log = { sure: Map<string, unknown>; seen: Map<string, unknown>; upto: number; waiting: Entry[]; since: number; round: number };
const logs = new Map<string, Log>();

const copy = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));
const ears = new Set<() => void>();
let turn = 0;
const changed = (): void => {
  turn++;
  for (const f of ears) f();
};
const listen = (f: () => void): (() => void) => {
  ears.add(f);
  const other = listenHere(f);
  return () => {
    ears.delete(f);
    other();
  };
};

const logOf = (chat: string): Log => {
  let it = logs.get(chat);
  if (!it) logs.set(chat, (it = { sure: new Map(), seen: new Map(), upto: 0, waiting: [], since: 0, round: 0 }));
  return it;
};

/** Numbers from words: small, and the same everywhere (xmur3 and mulberry32). */
function chance(seed: string): () => number {
  let a = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    a = Math.imul(a ^ seed.charCodeAt(i), 3432918353);
    a = (a << 13) | (a >>> 19);
  }
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An action cannot be shown before its turn comes: what it draws from is not known yet. */
const LATER = Symbol('later');

/** Does one action on `states`. False when it could not be done yet. */
function act(states: Map<string, unknown>, e: Entry & { by: string; at: number }, seed: string | null): boolean {
  const kind = kinds.get(e.n);
  const f = kind && Object.prototype.hasOwnProperty.call(kind.do, e.a) ? kind.do[e.a] : null;
  if (!f) return true;
  if (!states.has(e.n)) states.set(e.n, copy(kind!.start));
  const random = seed === null ? () => { throw LATER; } : chance(seed);
  try {
    (f as (state: unknown, by: By, ...args: unknown[]) => void)(states.get(e.n), { id: e.by, at: e.at, random }, ...copy(e.x));
  } catch (err) {
    if (err === LATER) return false;
    // What it had done by then stays done: it is the same on every phone.
    log('error', `"${e.n}.${e.a}" threw.`, err);
  }
  // As it is once it was kept, or told to somebody: `Infinity` and a `Map` do not get there, and would be there only for some.
  states.set(e.n, copy(states.get(e.n)));
  return true;
}

/** What is shown: what is certain, and over it what this person did and nobody confirmed yet. */
function look(l: Log): void {
  l.seen = new Map([...l.sure].map(([n, s]) => [n, copy(s)]));
  const by = here.me?.id ?? '';
  for (const e of l.waiting) {
    const before = copy(l.seen.get(e.n));
    if (!act(l.seen, { ...e, by, at: Date.now() }, null)) l.seen.set(e.n, before ?? copy(kinds.get(e.n)?.start));
  }
  changed();
}

/**
 * From the app: actions in their order. With `from`, how things were at `from.upto` takes
 * the place of everything that was here, and `list` has all that came after it. `round`
 * goes back with what is worked out from there, for the app to know what it stands on.
 */
export function placed(chat: string, list: Placed[], from?: { upto: number; states: Record<string, unknown> }, round = 0): void {
  const l = logOf(chat);
  if (from) {
    l.sure = new Map(Object.entries(from.states));
    l.upto = from.upto;
    l.since = 0;
    l.round = round;
  }
  for (const e of list) {
    l.waiting = l.waiting.filter((w) => w.k !== e.k);
    if (e.seq <= l.upto) continue;
    l.upto = e.seq;
    l.since++;
    // With the moment that the server wrote down, which whoever acts cannot know before.
    act(l.sure, e, `${e.seq}:${e.at}:${e.k}`);
  }
  look(l);
  if (l.since >= 50) keep(chat);
}

/** The app keeps how things are, so that the next time does not begin from the first action. */
export function keep(chat: string): void {
  const l = logs.get(chat);
  if (!l?.since) return;
  l.since = 0;
  tell('shared.keep', chat, l.upto, Object.fromEntries(l.sure), l.round);
}
/** Of every chat, and not only of the one that is open: somebody there may be asking. */
export function keepAll(): void {
  for (const chat of logs.keys()) keep(chat);
}

export function lost(chat: string, k: string): void {
  const l = logOf(chat);
  l.waiting = l.waiting.filter((w) => w.k !== k);
  look(l);
}

/** How many may be on their way at the same time. More than these, and it is a mod that does not stop. */
const WAITING_MOST = 50;
const RESERVED = ['use', 'state'];
export function shared<S, D extends Record<string, Action<S>>>(name: string, kind: { start: S; do: D }): Shared<S, D> {
  if (kinds.has(name)) throw new Error(`"${name}" is shared already. Give this one another name.`);
  kinds.set(name, kind as unknown as Kind);
  const alone = copy(kind.start);
  const read = (): S => {
    if (!here.chat) return alone;
    const { seen } = logOf(here.chat.id);
    // The same object each time, until something is done to it: an effect may depend on it.
    if (!seen.has(name)) seen.set(name, copy(kind.start));
    return seen.get(name) as S;
  };
  const it: Record<string, unknown> = {
    use() {
      useOutside(listen, () => turn);
      return read();
    },
  };
  Object.defineProperty(it, 'state', { get: read, enumerable: true });
  for (const a of Object.keys(kind.do)) {
    if (RESERVED.includes(a)) throw new Error(`An action cannot be called "${a}".`);
    it[a] = (...x: unknown[]) => {
      const who = drawing();
      if (who) throw new Error(`"${name}.${a}" was called while ${who} was being drawn, so it would be called again and again. Call it in an event, like onPress.`);
      const { chat } = here;
      if (!chat) return log('warn', `"${name}.${a}" was called with no chat open. Nothing happened.`);
      const e: Entry = { n: name, a, x: copy(x), k: Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8) };
      const l = logOf(chat.id);
      if (l.waiting.length >= WAITING_MOST) return log('warn', `${WAITING_MOST} actions are waiting to be sent already. "${name}.${a}" was left out.`);
      l.waiting.push(e);
      tell('shared.add', chat.id, e);
      look(l);
    };
  }
  return it as Shared<S, D>;
}
