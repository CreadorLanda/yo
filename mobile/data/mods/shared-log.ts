import type { Entry, Placed } from '@/data/mods/host';
import { isRaw } from '@/data/creations/model';

/**
 * The shared log of one chat, as this phone has it: what every mod in it did, in
 * the order of the server (docs/tech/creators.md, 7.4). The entries arrive from the
 * socket and from the server, twice, late or with some missing in the middle, and
 * go out once each and in order. Pure: the server, the keys and the disk are given.
 */
export type Sealed = { seq: number; sender: string; body: string; at: number };
export type Opened = { seq: number; id: string; by: string; at: number; entry?: Entry; states?: { upto: number; states: Record<string, unknown> }; asks?: true };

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
  /** Brings it up to date. Called on opening the chat, after falling, and when something is missing. */
  sync: () => Promise<void>;
  /** One that came by the socket. */
  hear: (it: Sealed) => void;
  add: (id: string, entry: Entry) => Promise<number>;
  tell: (text: string) => Promise<number>;
  /** Everything known of one mod, for when it starts. */
  of: (id: string) => Opened[];
  /** There are entries from before that this phone cannot open, or that the server no longer has. */
  missing: () => boolean;
};

export function sharedLog(doors: LogDoors, news: (list: Opened[]) => void): SharedLog {
  const all = new Map<number, Opened>();
  /** The last one that went out. Whatever comes before it is known. */
  let upto = 0;
  let begun = false;
  let gap = false;
  let running: Promise<void> | null = null;
  let again = false;
  const early = new Map<number, Sealed>();

  /** Opens some in their order, and tells of the ones that say something. */
  async function take(list: Sealed[]): Promise<void> {
    const fresh: Opened[] = [];
    for (const it of list) {
      if (it.seq <= upto) continue;
      const opened = it.body.length > ENTRY_MOST * 4 ? null : readShared(await doors.open(it), it);
      upto = it.seq;
      if (!opened) {
        gap = true;
        continue;
      }
      all.set(it.seq, opened);
      fresh.push(opened);
    }
    if (!fresh.length) return;
    doors.keep(fresh);
    news(fresh);
  }

  async function bring(): Promise<void> {
    if (!begun) {
      for (const it of await doors.kept().catch(() => [])) {
        all.set(it.seq, it);
        upto = Math.max(upto, it.seq);
      }
      begun = true;
    }
    do {
      again = false;
      for (;;) {
        const { entries, first } = await doors.after(upto);
        if (first > upto + 1) gap = true;
        const next = entries.filter((e) => e.seq > upto).sort((a, b) => a.seq - b.seq);
        if (!next.length) break;
        await take(next);
        if (entries.length < 200) break;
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
    sync() {
      if (running) {
        again = true;
        return running;
      }
      running = bring().finally(() => (running = null));
      return running;
    },
    hear(it) {
      if (begun && !running && it.seq === upto + 1) {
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
    missing: () => gap,
  };
  return log;
}

/** What a mod is given when it starts: the newest picture of how things were, and what came after it. */
export function beginning(list: Opened[], own: { upto: number; states: Record<string, unknown> } | null, person: (userId: string) => string): { from?: { upto: number; states: Record<string, unknown> }; list: Placed[] } {
  let from = own;
  for (const it of list) if (it.states && (!from || it.states.upto > from.upto)) from = it.states;
  const after = list.filter((it): it is Opened & { entry: Entry } => !!it.entry && it.seq > (from?.upto ?? 0));
  return { ...(from ? { from } : {}), list: after.map((it) => ({ ...it.entry, seq: it.seq, at: it.at, by: person(it.by) })) };
}
