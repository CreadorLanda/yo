import type { Entry, Placed } from '@/data/mods/host';
import { isRaw } from '@/data/creations/model';

/**
 * The shared log of one chat, as this phone has it: what every mod in it did, in
 * the order of the server (docs/tech/creators.md, 7.4). The entries arrive from the
 * socket and from the server, twice, late or with some missing in the middle, and
 * go out once each and in order. Pure: the server, the keys and the disk are given.
 */
/** How things are once everything up to `upto` is done, except for those `without` which it was worked out, as they did not open. */
export type Worked = { upto: number; states: Record<string, unknown>; without?: number[] };
export type Sealed = { seq: number; sender: string; body: string; at: number };
export type Opened = {
  seq: number;
  id: string;
  by: string;
  at: number;
  entry?: Entry;
  states?: Worked;
  asks?: true;
  /**
   * It could not be opened yet: what came, to be tried again when there is a key. Its `id` is empty, as is that of one
   * that says nothing: they are kept so that this phone knows that it has them all.
   */
  shut?: string;
};

export type LogDoors = {
  /** From the server: what comes after, and the lowest that this person may still have. */
  after: (seq: number) => Promise<{ entries: Sealed[]; first: number }>;
  add: (body: string) => Promise<{ seq: number; at: number }>;
  seal: (text: string) => Promise<string>;
  /** Null when there is no key for it, and there may never be: it is from before this person came. */
  open: (it: Sealed) => Promise<string | null>;
  kept: () => Promise<Opened[]>;
  keep: (list: Opened[]) => void;
  later: (f: () => void, ms: number) => void;
};

const ENTRY_MOST = 48 * 1024;
/** As much as the server keeps for a chat, in letters, and as many. */
export const LOG_LETTERS = 4 << 20;
export const LOG_MOST = 2000;
/**
 * How many that did not open are kept to be tried again, and for how long after they were sent. The key of a group comes
 * with a message and is mostly a moment behind, so they are tried soon, and then less and less often.
 */
const SHUT_MOST = 50;
const TRIES_FOR = 3 * 24 * 3600_000;
const TRY_FIRST = 2000;
const TRY_LAST = 3600_000;
/** For this long nobody is told how things are, as they may be missing it. */
const AWAITS_FOR = 10 * 60_000;
const str = (v: unknown, most: number): v is string => typeof v === 'string' && v !== '' && v.length <= most;

/** What an entry says, once it is open. It is somebody else's word. */
export function readShared(text: string | null, it: Pick<Sealed, 'seq' | 'sender' | 'at'>): Opened | null {
  if (text === null || text.length > ENTRY_MOST * 2) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRaw(raw) || !str(raw.m, 64)) return null;
  const head = { seq: it.seq, id: raw.m, by: it.sender, at: it.at };
  if (raw.ask === true) return { ...head, asks: true };
  if (isRaw(raw.s) && typeof raw.u === 'number' && Number.isInteger(raw.u) && raw.u < it.seq) return { ...head, states: { upto: raw.u, states: raw.s } };
  const { n, a, x, k } = raw;
  return str(n, 40) && str(a, 40) && Array.isArray(x) && str(k, 40) ? { ...head, entry: { n, a, x, k } } : null;
}
export const writeShared = (id: string, entry: Entry): string => JSON.stringify({ m: id, ...entry });
export const writeStates = (id: string, upto: number, states: Record<string, unknown>): string => JSON.stringify({ m: id, u: upto, s: states });
export const writeAsk = (id: string): string => JSON.stringify({ m: id, ask: true });

export type SharedLog = {
  /** What is on the disk. Nothing is fetched. */
  load: () => Promise<void>;
  /** Brings it up to date. Called on opening the chat, after falling, and when something is missing. */
  sync: () => Promise<void>;
  /** One that came by the socket. */
  hear: (it: Sealed) => void;
  add: (id: string, entry: Entry) => Promise<number>;
  tell: (text: string) => Promise<number>;
  /** Everything known of one mod, for when it starts. */
  of: (id: string) => Opened[];
  /**
   * From here on this phone has them all. Before it there is something that it does not have, because the server has it
   * no more, because this person was not in the chat yet, or because it does not open. One in the middle that does not
   * open is something else: it is tried again. 1 when nothing is missing.
   */
  begins: () => number;
  /** The last one that is known. */
  upto: () => number;
  /** Those that did not open, and may still. */
  shut: () => number[];
  /** One of them came just now, so what is worked out now is probably missing it. */
  awaits: () => boolean;
};

/** `again`: some that did not open before did now, so what came after them is to be done anew. */
export function sharedLog(doors: LogDoors, news: (list: Opened[], again: boolean) => void, now: () => number = Date.now): SharedLog {
  const all = new Map<number, Opened>();
  const letters = new Map<number, number>();
  let size = 0;
  /** The last one that went out. Whatever comes before it is known. */
  let upto = 0;
  let loading: Promise<void> | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  const early = new Map<number, Sealed>();
  const tries = new Map<number, { times: number; next: number }>();
  let planned = false;

  const drop = (seq: number): void => {
    size -= letters.get(seq) ?? 0;
    letters.delete(seq);
    all.delete(seq);
  };
  const put = (it: Opened): void => {
    const much = JSON.stringify(it).length;
    size += much - (letters.get(it.seq) ?? 0);
    // One that was there keeps its place, so the first ones here are always the oldest.
    all.set(it.seq, it);
    letters.set(it.seq, much);
    for (const seq of all.keys()) {
      if (all.size <= LOG_MOST && size <= LOG_LETTERS) break;
      drop(seq);
    }
  };
  const hopes = (it: Opened): boolean => !!it.shut && now() - it.at <= TRIES_FOR;
  const shut = (): Opened[] => [...all.values()].filter((it) => it.shut !== undefined);

  /** Opens some in their order, and tells of the ones that say something. */
  async function take(list: Sealed[]): Promise<void> {
    const fresh: Opened[] = [];
    const kept: Opened[] = [];
    for (const it of list) {
      if (it.seq <= upto) continue;
      const text = it.body.length > ENTRY_MOST * 4 ? '' : await doors.open(it);
      upto = it.seq;
      const nothing = { seq: it.seq, id: '', by: it.sender, at: it.at };
      const opened = text === null ? { ...nothing, shut: it.body } : (readShared(text, it) ?? nothing);
      put(opened);
      kept.push(opened);
      if (opened.id) fresh.push(opened);
    }
    for (const it of shut().slice(0, -SHUT_MOST)) put({ ...it, shut: '' });
    if (kept.length) doors.keep(kept);
    if (fresh.length) news(fresh, false);
    plan();
  }

  /** The next time that one of them is tried, if nothing else happens before. */
  function plan(): void {
    if (planned) return;
    const next = Math.min(...shut().filter(hopes).map((it) => tries.get(it.seq)?.next ?? now() + TRY_FIRST));
    if (next === Infinity) return;
    planned = true;
    doors.later(() => {
      planned = false;
      void log.sync().catch(() => {});
    }, Math.max(TRY_FIRST, next - now()));
  }

  async function retry(): Promise<void> {
    const open: Opened[] = [];
    for (const it of shut()) {
      const was = tries.get(it.seq) ?? { times: 0, next: 0 };
      if (!hopes(it) || was.next > now()) continue;
      tries.set(it.seq, { times: was.times + 1, next: now() + Math.min(TRY_LAST, TRY_FIRST * 2 ** was.times) });
      const text = await doors.open({ seq: it.seq, sender: it.by, body: it.shut!, at: it.at });
      if (text === null) continue;
      const opened = readShared(text, { seq: it.seq, sender: it.by, at: it.at }) ?? { seq: it.seq, id: '', by: it.by, at: it.at };
      put(opened);
      open.push(opened);
    }
    if (!open.length) return;
    doors.keep(open);
    news(open, true);
  }

  /** Those that came by the socket, for as long as one comes after the other. */
  async function drain(): Promise<void> {
    for (const seq of [...early.keys()].sort((a, b) => a - b)) {
      const it = early.get(seq)!;
      if (seq > upto + 1) return;
      early.delete(seq);
      await take([it]);
    }
  }

  const load = (): Promise<void> =>
    (loading ??= (async () => {
      for (const it of (await doors.kept().catch(() => [])).sort((a, b) => a.seq - b.seq)) {
        put(it);
        upto = Math.max(upto, it.seq);
      }
    })());

  async function bring(): Promise<void> {
    await load();
    await retry();
    plan();
    do {
      again = false;
      // What the socket brought already is not asked for.
      await drain();
      for (;;) {
        const got = await doors.after(upto);
        // What was before that is not to be had any more.
        upto = Math.max(upto, got.first - 1);
        const next = got.entries.filter((e) => e.seq > upto).sort((a, b) => a.seq - b.seq);
        if (!next.length) break;
        await take(next);
        if (got.entries.length < 200) break;
      }
      await drain();
      // Something in the middle is missing still.
      if (early.size) again = true;
    } while (again);
  }

  const log: SharedLog = {
    load,
    sync() {
      if (running) {
        again = true;
        return running;
      }
      running = bring().finally(() => (running = null));
      return running;
    },
    hear(it) {
      if (loading && !running && it.seq === upto + 1) {
        running = take([it]).finally(() => {
          running = null;
          if (early.size) void log.sync().catch(() => {});
        });
        return;
      }
      if (it.seq <= upto) return;
      if (early.size < 500) early.set(it.seq, it);
      if (!running) void log.sync().catch(() => {});
    },
    add: (id, entry) => log.tell(writeShared(id, entry)),
    async tell(text) {
      const body = await doors.seal(text);
      const { seq } = await doors.add(body);
      return seq;
    },
    of: (id) => [...all.values()].filter((it) => it.id === id).sort((a, b) => a.seq - b.seq),
    begins() {
      let at = upto + 1;
      while (all.has(at - 1)) at--;
      while (all.get(at)?.shut !== undefined) at++;
      return at;
    },
    upto: () => upto,
    shut: () => shut().filter(hopes).map((it) => it.seq),
    awaits: () => shut().some((it) => it.shut && now() - it.at < AWAITS_FOR && it.seq >= log.begins()),
  };
  return log;
}

/**
 * What a mod is given of `list`: what was done after `from`, and what `me` did before it,
 * for the mod to know that it arrived.
 */
export const beginning = (list: Opened[], from: Worked | null, person: (userId: string) => string, me?: string): Placed[] =>
  list
    .filter((it): it is Opened & { entry: Entry } => !!it.entry && (it.seq > (from?.upto ?? 0) || it.by === me))
    .map((it) => ({ ...it.entry, seq: it.seq, at: it.at, by: person(it.by) }));

/**
 * What this phone was told when it asked: the first answer after a question of its own, if
 * it says how things were at `least` or later. Nobody else says to it how things are.
 */
export function told(list: Opened[], me: string, least: number): Worked | null {
  let found: Worked | null = null;
  let waits = false;
  for (const it of list) {
    if (it.asks && it.by === me) waits = true;
    else if (it.states && waits) {
      waits = false;
      if (it.states.upto >= least) found = it.states;
    }
  }
  return found;
}

/** The last time that somebody else asked and nobody answered, or 0. */
export function unanswered(list: Opened[], me: string): number {
  let asked = 0;
  for (const it of list) {
    if (it.asks && it.by !== me) asked = it.seq;
    else if (it.states) asked = 0;
  }
  return asked;
}
