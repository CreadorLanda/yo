/**
 * What a game keeps, on the phone and on the server (docs/tech/creators.md, 5.4),
 * so that another phone goes on from there. Each time it is written down its
 * `turn` goes up by one, and the higher one is the newer. Everything outside is
 * given to it: where it is written, the server, and time.
 */
export type Values = Record<string, unknown>;
type Kept = { data: Values; turn: number };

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
  read: () => { data: Values; turn: number; told: boolean };
  write: (kept: Kept & { told: boolean }) => void;
  /** Left out for what stays on this phone. */
  server?: Server;
  later?: (f: () => void, ms: number) => ReturnType<typeof setTimeout>;
  never?: (timer: ReturnType<typeof setTimeout>) => void;
}): Progress {
  let { data, turn, told } = read();
  let changed = false;
  /** What was written since the server last agreed, on this phone and in this opening. */
  const mine = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let telling: Promise<void> | null = null;
  /** The game was taken off this phone, and a page of it that is still closing has nothing more to say. */
  let gone = false;

  const writeDown = () => write({ data, turn, told });
  const push = async (tries = TRIES): Promise<void> => {
    if (timer) never(timer);
    timer = undefined;
    if (telling) await telling;
    if (!server || told || turn < 1) return;
    const sent = { data, turn };
    const saying = [...mine];
    const said = (async () => {
      const answer = await server.put(sent).catch(() => null);
      if (!answer) return;
      if (answer === 'kept') {
        for (const key of saying) if (data[key] === sent.data[key]) mine.delete(key);
        if (turn === sent.turn) told = true;
        writeDown();
        return;
      }
      // Another phone wrote meanwhile. What was done here goes on top of it, and nothing else of this one.
      const there = readKept(answer.older);
      if (!there || !tries) return;
      const next = { ...there.data };
      for (const key of mine) {
        if (data[key] === undefined) delete next[key];
        else next[key] = data[key];
      }
      data = next;
      told = !mine.size;
      turn = there.turn + (told ? 0 : 1);
      writeDown();
    })();
    telling = said;
    await said;
    telling = null;
    if (!told && turn !== sent.turn && tries) await push(tries - 1);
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
      turn++;
      told = false;
      writeDown();
      if (server) timer ??= later(() => void push(), TOLD_AFTER);
    },
    async pull() {
      if (!server || gone) return;
      const there = readKept(await server.get().catch(() => null));
      if (there && there.turn > turn) {
        const next = { ...there.data };
        // The game may have begun already, with what was here.
        for (const key of mine) if (data[key] !== undefined) next[key] = data[key];
        data = next;
        turn = there.turn + (mine.size ? 1 : 0);
        told = !mine.size;
        writeDown();
      }
      if (!told) await push();
    },
    push: () => push(),
    async empty() {
      data = {};
      mine.clear();
      changed = false;
      if (server) turn = Math.max(turn, readKept(await server.get().catch(() => null))?.turn ?? 0);
      if (!turn) return;
      turn++;
      told = false;
      writeDown();
      await push();
    },
    async drop() {
      if (changed) {
        changed = false;
        turn++;
        told = false;
        writeDown();
      }
      if (server && turn && !told) await push();
      gone = true;
      if (timer) never(timer);
      timer = undefined;
      // With no network to tell it, it waits here: nobody else has it, and it is theirs.
      if (server && turn && !told) return;
      data = {};
      turn = 0;
      writeDown();
    },
  };
}
