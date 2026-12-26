import type { Entry, Placed } from '@/data/mods/host';
import { isRaw } from '@/data/creations/model';

/**
 * The shared log of one chat, as this phone has it: what every mod in it did, in
 * the order of the server (docs/tech/creators.md, 7.4). The entries arrive from the
 * socket and from the server, twice, late or with some missing in the middle, and
 * go out once each and in order. Pure: the server, the keys and the disk are given.
 */
export type Sealed = { seq: number; sender: string; body: string; at: number };
export type Opened = {
  seq: number;
  id: string;
  by: string;
  at: number;
  entry?: Entry;
  states?: { upto: number; states: Record<string, unknown> };
  asks?: true;
  /**
   * It could not be opened yet: what came, to be tried again when there is a key. Its `id` is empty, as is that of one
   * that says nothing: they are kept so that this phone knows that it has them all.
   */
  shut?: string;
};

export type LogDoors = {
  /** From the server: what comes after, and the lowest that it still has. */
  after: (seq: number) => Promise<{ entries: Sealed[]; first: number }>;
  add: (body: string) => Promise<{ seq: number; at: number }>;
  seal: (text: string) => Promise<string>;
  /** Null when there is no key for it, and there may never be: it is from before this person came. */
  open: (it: Sealed) => Promise<string | null>;
  kept: () => Promise<Opened[]>;
  keep: (list: Opened[]) => void;
};

const ENTRY_MOST = 48 * 1024;
/** As much as the server keeps for a chat, in letters, and as many. */
export const LOG_LETTERS = 4 << 20;
export const LOG_MOST = 2000;
/** How many that did not open are kept to be tried again, how often, and for how long after they were sent. */
const SHUT_MOST = 50;
const TRIES_MOST = 5;
const TRIES_FOR = 3 * 24 * 3600_000;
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
   * This phone came later: the first entries are not here, because the server has them no more or because this person
   * was not in the chat yet. One in the middle that does not open is something else: it is tried again.
   */
  late: () => boolean;
};

/** `again`: some that did not open before did now, so what came after them is to be done anew. */
export function sharedLog(doors: LogDoors, news: (list: Opened[], again: boolean) => void, now: () => number = Date.now): SharedLog {
  const all = new Map<number, Opened>();
  const letters = new Map<number, number>();
  let size = 0;
  /** The last one that went out. Whatever comes before it is known. */
  let upto = 0;
  /** The lowest that the server still has. */
  let first = 0;
  let loading: Promise<void> | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  const early = new Map<number, Sealed>();
  const tries = new Map<number, number>();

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
  }

  /** The key of a group sometimes comes a moment after what it closed. */
  async function retry(): Promise<void> {
    const open: Opened[] = [];
    for (const it of shut()) {
      const n = tries.get(it.seq) ?? 0;
      if (!it.shut || n >= TRIES_MOST || now() - it.at > TRIES_FOR) continue;
      tries.set(it.seq, n + 1);
      const text = await doors.open({ seq: it.seq, sender: it.by, body: it.shut, at: it.at });
      if (text === null) continue;
      const opened = readShared(text, { seq: it.seq, sender: it.by, at: it.at }) ?? { seq: it.seq, id: '', by: it.by, at: it.at };
      put(opened);
      open.push(opened);
    }
    if (!open.length) return;
    doors.keep(open);
    news(open, true);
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
    do {
      again = false;
      for (;;) {
        const got = await doors.after(upto);
        first = Math.max(first, got.first);
        const next = got.entries.filter((e) => e.seq > upto).sort((a, b) => a.seq - b.seq);
        if (!next.length) break;
        await take(next);
        if (got.entries.length < 200) break;
      }
      // What the socket brought meanwhile and the answer did not have.
      const waiting = [...early.values()].sort((a, b) => a.seq - b.seq);
      early.clear();
      for (const it of waiting) {
        if (it.seq === upto + 1) await take([it]);
        else if (it.seq > upto) again = true;
      }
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
    late() {
      let oldest: Opened | undefined;
      for (const it of all.values()) if (!oldest || it.seq < oldest.seq) oldest = it;
      return oldest ? oldest.seq > 1 || oldest.shut !== undefined : first > 1;
    },
  };
  return log;
}

/**
 * What a mod is given: how things were, and what was done after it. `states` is what
 * this phone worked out by itself, or what it was told when it asked, and without any,
 * everything is done from the first action.
 */
export function beginning(list: Opened[], states: { upto: number; states: Record<string, unknown> } | null, person: (userId: string) => string): { from?: { upto: number; states: Record<string, unknown> }; list: Placed[] } {
  const after = list.filter((it): it is Opened & { entry: Entry } => !!it.entry && it.seq > (states?.upto ?? 0));
  return { ...(states ? { from: states } : {}), list: after.map((it) => ({ ...it.entry, seq: it.seq, at: it.at, by: person(it.by) })) };
}

/** The first answer to a question that this phone asked at `asked`. Nobody else says to it how things are. */
export const answerTo = (list: Opened[], asked: number): { upto: number; states: Record<string, unknown> } | null => list.find((it) => it.states && it.seq > asked)?.states ?? null;

/** The last time that somebody else asked and nobody answered, or 0. */
export function unanswered(list: Opened[], me: string): number {
  let asked = 0;
  for (const it of list) {
    if (it.asks && it.by !== me) asked = it.seq;
    else if (it.states) asked = 0;
  }
  return asked;
}
