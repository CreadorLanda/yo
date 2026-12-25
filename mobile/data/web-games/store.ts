import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { api, ApiError, getBaseUrl } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';
import { putInBox } from '@/data/web-games/bridge';
import { keep, readKept, wipeKept } from '@/data/web-games/keep';
import { readWebGames, type WebGame, type WebPlay } from '@/data/web-games/model';
import { nameWebGames } from '@/data/web-games/names';

/**
 * The games that run in a closed page (#753), as this phone knows them: the
 * list, which stays so that they open without a network, and the box of small
 * things each one keeps, for each account.
 */
const LIST = 'list';
/** A list this old is asked for again, the next time somebody looks. */
const FRESH_MS = 10 * 60_000;

let games: WebGame[] | null = null;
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
  nameWebGames([]);
  asked = null;
  opened = null;
  wipeKept();
  listeners.forEach((l) => l());
}

export type Box = {
  all: () => Record<string, unknown>;
  put: (key: string, value: unknown) => void;
  /** Writes it down, if there is anything new. */
  save: () => void;
};

const boxName = (id: string) => {
  const who = getCurrentUser()?.id?.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return { who, name: `box-${who}-${id}` };
};

/** How to empty a box that a game has open, by its name: it would write what it holds over an empty one. */
const wipes = new Map<string, () => void>();

/** What a game keeps on this phone, for whoever is signed in when it opens. */
export function openBox(id: string): Box {
  const { who, name } = boxName(id);
  const was = who ? parsed(readKept(name)) : null;
  let box = (typeof was === 'object' && was !== null && !Array.isArray(was) ? was : {}) as Record<string, unknown>;
  let changed = false;
  wipes.set(name, () => {
    box = {};
    changed = false;
  });
  return {
    all: () => box,
    put: (key, value) => {
      const next = putInBox(box, key, value);
      if (!next) return;
      box = next;
      changed = true;
    },
    save: () => {
      if (!changed || !who) return;
      changed = false;
      keep(name, JSON.stringify(box));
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
export function emptyBox(id: string): void {
  const { name } = boxName(id);
  wipes.get(name)?.();
  keep(name, '{}');
}
