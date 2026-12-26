import type { Entry, Placed } from '@/data/mods/host';
import { isRaw } from '@/data/creations/model';

/**
 * The shared log of one chat, as this phone has it: what every mod in it did, in
 * the order of the server (docs/tech/creators.md, 7.4). The entries arrive from the
 * socket and from the server, twice, late or with some missing in the middle, and
 * go out once each and in order. Pure: the server, the keys and the disk are given.
 */
/**
 * How things are once everything up to `upto` is done, except for those `without` which it was worked out, as they did not
 * open. `partial`: nobody who had it all said so, and it is the best that somebody had.
 */
export type Worked = { upto: number; states: Record<string, unknown>; without?: number[]; partial?: true };
/**
 * What is known of a log beyond the entries that are still here. `first`: from there on this phone saw them all. `lost`: the
 * last action of each mod that was let go to make room. `ahead`: how much the clock of the server is ahead of this one.
 */
export type Mark = { first: number; lost: Record<string, number>; ahead: number };
export type Sealed = { seq: number; sender: string; body: string; at: number };
export type Opened = {
  seq: number;
  id: string;
  by: string;
  at: number;
  entry?: Entry;
  /** Written once in all: the same action under another number is the server giving it twice. */
  once?: string;
  states?: Worked;
  asks?: true;
  /**
   * It could not be opened yet: what came, to be tried again when there is a key. Its `id` is empty, as is that of one
   * that says nothing: they are kept so that this phone knows that it has them all.
   */
  shut?: string;
  /** When one that is shut came to this phone, by its own clock. */
  got?: number;
};

export type LogDoors = {
  /** From the server: what comes after, and the lowest that this person may still have. */
  after: (seq: number) => Promise<{ entries: Sealed[]; first: number }>;
  add: (body: string) => Promise<{ seq: number; at: number }>;
  seal: (text: string) => Promise<string>;
  /** Letters by chance, for each action. */
  once: () => string;
  /** Null when there is no key for it, and there may never be: it is from before this person came. */
  open: (it: Sealed) => Promise<string | null>;
  kept: () => Promise<{ list: Opened[]; mark: Mark | null }>;
  /** `from`: the ones before it are let go. */
  keep: (list: Opened[], from: number, mark: Mark) => void;
  later: (f: () => void, ms: number) => void;
};

const ENTRY_MOST = 48 * 1024;
/** As much as the server keeps for a chat, in letters, and as many. */
export const LOG_LETTERS = 4 << 20;
export const LOG_MOST = 2000;
/**
 * How many that did not open are kept to be tried again, and for how long after they came. The key of a group comes
 * with a message and is mostly a moment behind, so they are tried soon, and then less and less often.
 */
const SHUT_MOST = 500;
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
  if (isRaw(raw.s) && typeof raw.u === 'number' && Number.isInteger(raw.u) && raw.u < it.seq) return { ...head, states: { upto: raw.u, states: raw.s, ...(raw.f === 1 ? { partial: true } : {}) } };
  const { n, a, x, k } = raw;
  return str(n, 40) && str(a, 40) && Array.isArray(x) && str(k, 40) ? { ...head, entry: { n, a, x, k }, ...(str(raw.z, 40) ? { once: raw.z } : {}) } : null;
}
export const writeShared = (id: string, entry: Entry, once?: string): string => JSON.stringify({ m: id, ...entry, z: once });
export const writeStates = (id: string, { upto, states, partial }: Worked): string => JSON.stringify({ m: id, u: upto, s: states, ...(partial ? { f: 1 } : {}) });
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
   * From here on this phone saw them all, though it may have let some go since. Before it there is something that it never
   * had, because the server has it no more, because this person was not in the chat yet, or because it does not open. One in
   * the middle that does not open is something else: it is tried again. 1 when nothing is missing.
   */
  begins: () => number;
  /** The last action of a mod that was let go, or 0: how things are has to be known from there on. */
  lost: (id: string) => number;
  /** The time of the server, as well as this phone knows it. */
  now: () => number;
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
  let mark: Mark = { first: 1, lost: {}, ahead: 0 };
  /** Where each action was done. */
  const done = new Map<string, number>();
  const tries = new Map<number, { times: number; next: number }>();
  let planned = false;

  const word = (it: Opened | undefined): string | null => (it?.once ? `${it.by} ${it.once}` : null);
  const drop = (seq: number): void => {
    const said = word(all.get(seq));
    if (said !== null && done.get(said) === seq) done.delete(said);
    size -= letters.get(seq) ?? 0;
    letters.delete(seq);
    all.delete(seq);
  };
  const put = (it: Opened): void => {
    const said = word(it);
    if (said !== null) done.set(said, it.seq);
    const much = JSON.stringify(it).length;
    size += much - (letters.get(it.seq) ?? 0);
    // One that was there keeps its place, so the first ones here are always the oldest.
    all.set(it.seq, it);
    letters.set(it.seq, much);
    for (const seq of all.keys()) {
      if (all.size <= LOG_MOST && size <= LOG_LETTERS) break;
      const gone = all.get(seq)!;
      if (gone.entry) mark.lost[gone.id] = seq;
      drop(seq);
    }
  };
  /**
   * What is sealed is opened however old it is, as it may come long after others by the same person. So it is here that an
   * action counts once: the first of its number stays, and any after it says nothing.
   */
  const counted = (it: Opened): Opened[] => {
    const at = done.get(word(it) ?? '');
    if (at === undefined || at === it.seq) return [it];
    const nothing = ({ seq, by, at: when }: Opened): Opened => ({ seq, id: '', by, at: when });
    return at < it.seq ? [nothing(it)] : [it, nothing(all.get(at)!)];
  };
  const hopes = (it: Opened): boolean => !!it.shut && now() - (it.got ?? 0) <= TRIES_FOR;
  const shut = (): Opened[] => [...all.values()].filter((it) => it.shut !== undefined);

  const keep = (list: Opened[]): void => doors.keep(list, all.keys().next().value ?? upto + 1, { ...mark, lost: { ...mark.lost } });

  /** Opens some in their order, and tells of the ones that say something. */
  async function take(list: Sealed[]): Promise<void> {
    const fresh: Opened[] = [];
    const kept: Opened[] = [];
    for (const it of list) {
      if (it.seq <= upto) continue;
      const text = it.body.length > ENTRY_MOST * 4 ? '' : await doors.open(it);
      // Some between them are gone from the server.
      if (it.seq > upto + 1) mark.first = it.seq;
      upto = it.seq;
      // Those that begin the log and do not open are from before this person came, or before this phone.
      if (text === null && mark.first === it.seq) mark.first = it.seq + 1;
      const nothing = { seq: it.seq, id: '', by: it.sender, at: it.at };
      const [opened] = text === null ? [{ ...nothing, shut: it.body, got: now() }] : counted(readShared(text, it) ?? nothing);
      put(opened);
      kept.push(opened);
      if (opened.id) fresh.push(opened);
    }
    for (const it of shut().slice(0, -SHUT_MOST)) put({ ...it, shut: '' });
    if (kept.length) keep(kept);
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
      for (const it of counted(opened).reverse()) {
        put(it);
        open.push(it);
      }
    }
    if (!open.length) return;
    for (let it = all.get(mark.first - 1); it && it.shut === undefined; it = all.get(mark.first - 1)) mark.first--;
    keep(open);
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
      const was = await doors.kept().catch(() => null);
      if (was?.mark) mark = { ...was.mark, lost: { ...was.mark.lost } };
      upto = mark.first - 1;
      for (const it of (was?.list ?? []).sort((a, b) => a.seq - b.seq)) {
        // One was never written, as the app was closed: what is before it does not count.
        if (all.size && it.seq > upto + 1) mark.first = it.seq;
        put(it);
        upto = Math.max(upto, it.seq);
      }
    })());

  async function bring(): Promise<void> {
    await load();
    await retry();
    plan();
    let still = 0;
    do {
      again = false;
      const before = upto;
      // What the socket brought already is not asked for.
      await drain();
      for (;;) {
        const got = await doors.after(upto);
        if (got.first - 1 > upto) {
          // What was before that is not to be had any more.
          upto = got.first - 1;
          mark.first = got.first;
          keep([]);
        }
        const next = got.entries.filter((e) => e.seq > upto).sort((a, b) => a.seq - b.seq);
        if (!next.length) break;
        await take(next);
        if (got.entries.length < 200) break;
      }
      await drain();
      if (!early.size) continue;
      // Something in the middle is missing still. What the server does not have either, nobody will bring.
      still = upto > before ? 0 : still + 1;
      if (still < 2) again = true;
      else early.clear();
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
    add: (id, entry) => log.tell(writeShared(id, entry, doors.once())),
    async tell(text) {
      const body = await doors.seal(text);
      const { seq, at } = await doors.add(body);
      if (at) mark.ahead = at - now();
      return seq;
    },
    of: (id) => [...all.values()].filter((it) => it.id === id).sort((a, b) => a.seq - b.seq),
    begins: () => mark.first,
    lost: (id) => mark.lost[id] ?? 0,
    now: () => now() + mark.ahead,
    upto: () => upto,
    shut: () => shut().filter((it) => it.shut).map((it) => it.seq),
    awaits: () => shut().some((it) => it.shut && now() - (it.got ?? 0) < AWAITS_FOR && it.seq >= log.begins()),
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

/** Whether something said in `it` answers a question asked at `asked`: it has to know of everything until then. */
export const answers = (it: Opened, asked: number): boolean => !!it.states && it.states.upto >= asked - 1;

/**
 * What this phone was told when it asked: the first answer after a question of its own, if it says how things were at
 * `least` or later. Nobody else says to it how things are. One that is only the best that somebody had is taken when there
 * is no other.
 */
export function told(list: Opened[], me: string, least: number, partial: boolean): Worked | null {
  let found: Worked | null = null;
  let asked = 0;
  for (const it of list) {
    if (it.asks && it.by === me) asked = it.seq;
    else if (asked && it.states && !!it.states.partial === partial && answers(it, asked)) {
      asked = 0;
      if (it.states.upto >= least) found = it.states;
    }
  }
  return found;
}

/** The last question that nobody answered, or 0. To whoever has no more than the best that somebody had, such an answer is one too. */
export function unanswered(list: Opened[], partial: boolean): number {
  let asked = 0;
  for (const it of list) {
    if (it.asks) asked = it.seq;
    else if (asked && answers(it, asked) && (partial || !it.states!.partial)) asked = 0;
  }
  return asked;
}
