import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { api, ApiError, getBaseUrl } from '@/data/api/client';
import { getSave, putSave } from '@/data/api/creations';
import { getCurrentUser } from '@/data/auth-store';
import { putInBox } from '@/data/web-games/bridge';
import { keep, readKept, wipeKept } from '@/data/web-games/keep';
import { readHousePages, readWebGames, type WebGame, type WebPlay } from '@/data/web-games/model';
import { nameWebGames } from '@/data/web-games/names';
import { progress, type Progress, type Server } from '@/data/web-games/progress';

/**
 * The games that run in a closed page (#753), as this phone knows them: the
 * list, which stays so that they open without a network, and the box of small
 * things each one keeps, for each account.
 */
const LIST = 'list';
/** A list this old is asked for again, the next time somebody looks. */
const FRESH_MS = 10 * 60_000;

let games: WebGame[] | null = null;
let pages: WebGame[] = [];
let asked: Promise<void> | null = null;
let askedAt = 0;
const listeners = new Set<() => void>();

function parsed(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function list(answer: unknown): void {
  games = readWebGames(answer, getBaseUrl());
  pages = readHousePages(answer, getBaseUrl());
  nameWebGames(games);
}

/** Every game of ours, or null while nothing is known: no answer yet, and none kept from before. */
export function webGames(): WebGame[] | null {
  if (!games) {
    const kept = parsed(readKept(LIST));
    if (kept) list(kept);
  }
  return games;
}

/**
 * Games from somewhere else than our own list: the ones of creators that this
 * person said yes to. They come from what is installed, which says here how to
 * read them (data/web-games/creators.ts).
 */
export type MoreGames = { all: () => readonly WebGame[]; on: (listener: () => void) => () => void };
const NONE: readonly WebGame[] = [];
let more: MoreGames = { all: () => NONE, on: () => () => {} };
export function alsoPlay(games: MoreGames): void {
  more = games;
}
const moreGames = () => more.all();
const onMore = (listener: () => void) => more.on(listener);

/** One of ours, or one of a creator that this person said yes to. */
export const webGame = (id: string): WebGame | undefined => webGames()?.find((g) => g.id === id) ?? moreGames().find((g) => g.id === id);

/** A page of the house that is no game, once it is known where it is. */
const housePage = (id: string): WebGame | undefined => (webGames(), pages.find((p) => p.id === id));
export function useHousePage(id: string): WebGame | undefined {
  useEffect(() => void loadWebGames(), []);
  const get = () => housePage(id);
  return useSyncExternalStore(subscribe, get, get);
}

/** `now`: what is known here is wrong, so its age does not matter. */
export function loadWebGames({ now = false } = {}): Promise<void> {
  if (!now && asked && Date.now() - askedAt < FRESH_MS) return asked;
  askedAt = Date.now();
  const mine = api.get<unknown>('/api/webgames').then(
    (answer) => {
      const text = JSON.stringify(answer);
      if (text === readKept(LIST) && games) return;
      keep(LIST, text);
      list(answer);
      listeners.forEach((l) => l());
    },
    (err) => {
      // A server older than this has none, and will not have in the next minutes.
      if (err instanceof ApiError && err.status === 404) {
        games ??= [];
        listeners.forEach((l) => l());
      } else if (asked === mine) asked = null;
    },
  );
  asked = mine;
  return mine;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ours first, and then the ones of creators that are on this phone, the last played before the others. */
export function useWebGames(): readonly WebGame[] | null {
  useEffect(() => void loadWebGames(), []);
  const ours = useSyncExternalStore(subscribe, webGames, webGames);
  const others = useSyncExternalStore(onMore, moreGames, moreGames);
  return useMemo(() => (others.length ? [...(ours ?? []), ...others] : ours), [ours, others]);
}

/** Sign-out. */
export function resetWebGames(): void {
  games = null;
  pages = [];
  nameWebGames([]);
  asked = null;
  opened = null;
  open.clear();
  left++;
  wipeKept();
  listeners.forEach((l) => l());
}

export type Box = {
  all: () => Record<string, unknown>;
  put: (key: string, value: unknown) => void;
  /** Writes it down, if there is anything new. */
  save: () => void;
  /** Brings what is newer in this person's account, before the game asks for it. */
  pull: () => Promise<void>;
  /** The game is closing: the account is told at once. */
  push: () => void;
};

const boxName = (id: string) => {
  const who = getCurrentUser()?.id?.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return { who, name: `box-${who}-${id}` };
};

/** The boxes that were opened, by their names: another one would write what it holds over this one. */
const open = new Map<string, Progress>();

/** What is only being tried, from a computer or by the team, and what is under test, each keep what they keep in a box of their own, which no account knows of. */
const OWN = /^(dev|test)\./;

/** How many times somebody signed out: what was open before that writes and tells nothing after it. */
let left = 0;

/** The account's side of what a game keeps: always of whoever opened it, who may no longer be the one that is signed in. */
const serverOf = (id: string, theirs: () => boolean): Server | undefined =>
  OWN.test(id)
    ? undefined
    : {
        get: async () => (theirs() ? getSave(id) : null),
        put: async (kept) => {
          if (!theirs()) throw new Error('somebody else by now');
          return putSave(id, kept).then(
            () => 'kept' as const,
            (e: unknown) => {
              if (e instanceof ApiError && e.code === 'older') return { older: e.data };
              throw e;
            },
          );
        },
      };

function progressOf(id: string): Progress {
  const { who, name } = boxName(id);
  const me = getCurrentUser()?.id;
  const at = left;
  // Which turn the account has, and what changed since, beside the box: an older app reads the box alone.
  const mark = `${name}-turn`;
  return progress({
    read: () => {
      // A test begins with what there was, and what it does to it stays in the test.
      const from = id.startsWith('test.') && who && readKept(name) === null ? boxName(id.slice(5)).name : name;
      const was = who ? parsed(readKept(from)) : null;
      const data = (typeof was === 'object' && was !== null && !Array.isArray(was) ? was : {}) as Record<string, unknown>;
      const held = (who ? parsed(readKept(mark)) : null) as { turn?: unknown; told?: unknown; mine?: unknown; emptied?: unknown } | null;
      const turn = typeof held?.turn === 'number' && Number.isSafeInteger(held.turn) && held.turn >= 0 ? held.turn : 0;
      if (Array.isArray(held?.mine)) return { data, turn, mine: held.mine.filter((key) => typeof key === 'string'), emptied: held.emptied === true };
      // From before the names were written down, or before accounts had it: what was never told is all of this phone.
      return held?.told === true ? { data, turn, mine: [] } : { data, turn: Math.max(0, turn - 1), mine: Object.keys(data) };
    },
    write: ({ data, ...rest }) => {
      if (!who || at !== left) return;
      keep(name, JSON.stringify(data));
      keep(mark, JSON.stringify(rest));
    },
    server: who ? serverOf(id, () => at === left && getCurrentUser()?.id === me) : undefined,
  });
}

/** What a game keeps, for whoever is signed in when it opens. */
export function openBox(id: string): Box {
  // One for as long as the app runs: the last time it was open may still be telling the account, and would write over this one.
  const { name } = boxName(id);
  const it = open.get(name) ?? progressOf(id);
  open.set(name, it);
  return {
    all: it.all,
    put: (key, value) => void it.put(key, (all) => putInBox(all, key, value)),
    save: it.save,
    pull: it.pull,
    push: () => {
      it.save();
      void it.push();
    },
  };
}

/** What a game was opened with: a play from a message, and who sent it. Too much for an address. */
export type Opened = { play?: WebPlay; from?: string };
let opened: { id: string; what?: Opened } | null = null;

export function openWith(id: string, what?: Opened): void {
  opened = { id, what };
}

export const openedWith = (id: string): Opened | undefined => (opened?.id === id ? opened.what : undefined);

/** What a game kept, for whoever wants to see how much it is, or to empty it, with no game open. */
export const boxText = (id: string): string => readKept(boxName(id).name) ?? '{}';
export const emptyBox = (id: string): Promise<void> => (open.get(boxName(id).name) ?? progressOf(id)).empty();
/** It leaves this phone, and the account keeps what it has. */
export async function dropBox(id: string): Promise<void> {
  const { name } = boxName(id);
  const it = open.get(name) ?? progressOf(id);
  open.delete(name);
  await it.drop();
}
