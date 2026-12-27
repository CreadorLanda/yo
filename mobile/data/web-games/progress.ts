/**
 * What a game keeps, on the phone and on the server (docs/tech/creators.md, 5.4),
 * so that another phone goes on from there. The phone holds the `turn` of what
 * the server last agreed to, and which names changed here since. It tells the next
 * turn, once, however long it had no network: a phone that was away does not count
 * itself ahead of the others. When somebody else took that turn, what they wrote
 * is taken, and only the names that changed here go on top. Everything outside is
 * given to it: where it is written, the server, and time.
 */
export type Values = Record<string, unknown>;
type Kept = { data: Values; turn: number };
/** What is on the phone. */
export type Held = {
  data: Values;
  /** Of what the server agreed to. 0 when it never did. */
  turn: number;
  /** The names that changed here since. */
  mine: readonly string[];
  /** It was emptied here since: nothing of before stays, whoever wrote it. */
  emptied?: boolean;
};

export type Progress = {
  all: () => Values;
  /** False when there is no room for it. */
  put: (key: string, next: (all: Values) => Values | null) => boolean;
  /** Writes down what is new, and tells the server a little later. */
  save: () => void;
  /** Asks the server for what is newer there. */
  pull: () => Promise<void>;
  /** Tells the server now. */
  push: () => Promise<void>;
  /** All of it goes, here and there. */
  empty: () => Promise<void>;
  /** It leaves this phone. What the account has stays, for the other phones and for this one if the game comes back. */
  drop: () => Promise<void>;
};

export type Server = {
  get: () => Promise<unknown>;
  /** `older` is what is there, when that is as new or newer. */
  put: (kept: Kept) => Promise<'kept' | { older: unknown }>;
};

/** What a game does in a few seconds goes together. */
export const TOLD_AFTER = 4000;
const TRIES = 3;

const isValues = (v: unknown): v is Values => typeof v === 'object' && v !== null && !Array.isArray(v);
export function readKept(raw: unknown): Kept | null {
  if (!isValues(raw) || typeof raw.turn !== 'number' || !Number.isSafeInteger(raw.turn) || raw.turn < 1 || !isValues(raw.data)) return null;
  return { data: raw.data, turn: raw.turn };
}

export function progress({ read, write, server, later = (f, ms) => setTimeout(f, ms), never = clearTimeout }: {
  read: () => Held;
  write: (held: Held) => void;
  /** Left out for what stays on this phone. */
  server?: Server;
  later?: (f: () => void, ms: number) => ReturnType<typeof setTimeout>;
  never?: (timer: ReturnType<typeof setTimeout>) => void;
}): Progress {
  const was = read();
  let { data, turn } = was;
  let emptied = was.emptied === true;
  /** How many times it was emptied since it was opened. */
  let times = 0;
  const mine = new Set(was.mine);
  let changed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let telling: Promise<void> | null = null;
  /** The game was taken off this phone, and a page of it that is still closing has nothing more to say. */
  let gone = false;

  const isTold = () => !mine.size && !emptied;
  const writeDown = () => write({ data, turn, mine: [...mine], ...(emptied ? { emptied } : {}) });
  /** What is there, with what was done here on top of it and nothing else of this phone. */
  const take = (there: Kept) => {
    const next = emptied ? {} : { ...there.data };
    for (const key of mine) {
      if (JSON.stringify(data[key]) === JSON.stringify(next[key]) && !emptied) mine.delete(key);
      else if (data[key] === undefined) delete next[key];
      else next[key] = data[key];
    }
    data = next;
    turn = there.turn;
    writeDown();
  };
  const push = async (tries = TRIES): Promise<void> => {
    if (timer) never(timer);
    timer = undefined;
    if (telling) await telling;
    if (!server || isTold()) return;
    const sent = { data, turn: turn + 1 };
    const saying = [...mine];
    const at = times;
    let moved = false;
    const said = (async () => {
      const answer = await server.put(sent).catch(() => null);
      if (!answer) return;
      if (answer === 'kept') {
        for (const key of saying) if (data[key] === sent.data[key]) mine.delete(key);
        // Emptied meanwhile, that is still to be told.
        if (times === at) emptied = false;
        turn = sent.turn;
        moved = true;
        writeDown();
        return;
      }
      const there = readKept(answer.older);
      if (!there) return;
      take(there);
      moved = true;
    })();
    telling = said;
    await said;
    telling = null;
    if (moved && tries && !isTold()) await push(tries - 1);
  };

  return {
    all: () => data,
    put(key, next) {
      if (gone) return false;
      const now = next(data);
      if (!now) return false;
      data = now;
      changed = true;
      mine.add(key);
      return true;
    },
    save() {
      if (!changed || gone) return;
      changed = false;
      writeDown();
      if (server) timer ??= later(() => void push(), TOLD_AFTER);
    },
    async pull() {
      if (!server || gone) return;
      const there = readKept(await server.get().catch(() => null));
      // The game may have begun already, with what was here.
      if (there && there.turn > turn) take(there);
      if (!isTold()) await push();
    },
    push: () => push(),
    async empty() {
      data = {};
      mine.clear();
      changed = false;
      emptied = !!server;
      times++;
      writeDown();
      if (!server) return;
      // An account that never had any of it has nothing to be told.
      const there = await server.get().then((raw) => ({ kept: readKept(raw) }), () => null);
      if (there && !there.kept && !turn && !telling) {
        emptied = false;
        writeDown();
        if (isTold()) return;
      }
      await push();
    },
    async drop() {
      if (changed) {
        changed = false;
        writeDown();
      }
      if (server && !isTold()) await push();
      gone = true;
      if (timer) never(timer);
      timer = undefined;
      // With no network to tell it, it waits here: nobody else has it, and it is theirs.
      if (server && !isTold()) return;
      data = {};
      turn = 0;
      mine.clear();
      writeDown();
    },
  };
}
